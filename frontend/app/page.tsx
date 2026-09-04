'use client';

import { useState, useCallback } from 'react';
import { Globe } from '@phosphor-icons/react';
import { Badge } from '@/components/ui';
import { MeshDevices } from '@/components/mesh';
import { AccountBalances } from '@/components/accounts';
import { DemoFlow } from '@/components/payment';
import { TransactionLedger } from '@/components/transactions';
import { ActivityLog } from '@/components/activity';
import { PaymentForm } from '@/types';
import { initialPaymentForm, GOSSIP_PATH } from '@/lib/mockData';
import { useDevices, useActivity, useMeshActions, useMeshStore } from '@/lib/store/meshStore';
import { useAccounts, useTransactions } from '@/lib/query/hooks';
import { useSendDemoPayment, useIngestPacket } from '@/lib/query/hooks';

export default function Dashboard() {
  const [paymentForm, setPaymentForm] = useState<PaymentForm>(initialPaymentForm);
  const [isGossipRunning, setIsGossipRunning] = useState(false);

  const devices = useDevices();
  const activity = useActivity();
  const { gossipRound, resetMesh, addActivity } = useMeshActions();

  const { data: backendAccounts, isLoading: accountsLoading, error: accountsError } = useAccounts();
  const { data: backendTransactions, isLoading: transactionsLoading, error: transactionsError } = useTransactions();

  const accounts = (backendAccounts || []).map((acc) => ({
    vpa: acc.vpa,
    holder: acc.name,
    balance: acc.balance,
  }));

  const transactions = (backendTransactions || []).map((tx) => ({
    id: tx.id,
    senderVpa: tx.senderVpa,
    receiverVpa: tx.receiverVpa,
    amount: tx.amount,
    status: tx.status as 'SETTLED' | 'REJECTED' | 'DUPLICATE' | 'INVALID' | 'PENDING',
    bridgeNodeId: tx.bridgeNodeId,
    hopCount: tx.hopCount,
    settledAt: tx.settledAt,
  }));

  const sendDemoPaymentMutation = useSendDemoPayment();
  const ingestPacketMutation = useIngestPacket();

  const isInjecting = sendDemoPaymentMutation.isPending;
  const isUploading = ingestPacketMutation.isPending;
  const isDisabled = isGossipRunning || isInjecting || isUploading;

  const handleFormChange = useCallback((field: keyof PaymentForm, value: string) => {
    setPaymentForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleInject = useCallback(() => {
    const amount = parseFloat(paymentForm.amount);
    if (isNaN(amount) || amount <= 0) return;

    addActivity(`Payment packet created: ${paymentForm.sender} → ${paymentForm.receiver} (₹${amount})`);

    sendDemoPaymentMutation.mutate({
      senderVpa: paymentForm.sender,
      receiverVpa: paymentForm.receiver,
      amount,
      pinHash: paymentForm.pin,
    });
  }, [paymentForm, addActivity, sendDemoPaymentMutation]);

  const handleGossipRound = useCallback(() => {
    if (isGossipRunning) return;
    setIsGossipRunning(true);
    addActivity('Gossip round started');
    gossipRound(paymentForm.sender);
    
    setTimeout(() => setIsGossipRunning(false), GOSSIP_PATH.length * 300 + 500);
  }, [isGossipRunning, paymentForm.sender, gossipRound, addActivity]);

  const handleBridgeUpload = useCallback(() => {
    const { getPackets } = useMeshStore.getState();
    const bridgePackets = getPackets('phone-bridge');
    
    if (bridgePackets.length === 0) return;

    bridgePackets.forEach((packet) => {
      ingestPacketMutation.mutate({
        packet,
        bridgeNodeId: 'phone-bridge',
        hopCount: GOSSIP_PATH.length,
      });
    });
  }, [ingestPacketMutation]);

  const handleReset = useCallback(() => {
    resetMesh();
    setPaymentForm(initialPaymentForm);
  }, [resetMesh]);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] px-8 py-6 md:px-[32px] md:py-[24px]">
      <div className="max-w-[1280px] mx-auto space-y-4 md:space-y-6">
        {/* Header */}
        <header className="space-y-2">
          <div className="flex items-center gap-3">
            <Globe className="h-5 w-5 text-[var(--primary-blue)]" aria-hidden="true" />
            <h1 className="text-[20px] font-semibold text-[var(--text-primary)]">
              UPI Offline Mesh
            </h1>
            <Badge variant="step" size="sm">
              LIVE DEMO
            </Badge>
          </div>
          <p className="text-[13px] text-[var(--text-secondary)] max-w-3xl">
            Send money in a basement with zero internet. Encrypted packets gossip phone-to-phone until a bridge device walks outside, hits 4G, and silently settles the payment.
          </p>
        </header>

        {/* Demo Flow */}
        <DemoFlow
          form={paymentForm}
          onFormChange={handleFormChange}
          onInject={handleInject}
          onGossipRound={handleGossipRound}
          onBridgeUpload={handleBridgeUpload}
          onReset={handleReset}
          disabled={isDisabled}
          isGossipRunning={isGossipRunning}
          isBridgeUploading={isUploading}
        />

        {/* Two Column Area */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <MeshDevices devices={devices} />
          <AccountBalances
            accounts={accounts || []}
            idempotencyCacheEntries={transactions?.length || 0}
            isLoading={accountsLoading}
            error={accountsError as Error | null}
          />
        </div>

        {/* Transaction Ledger */}
        <TransactionLedger
          transactions={transactions || []}
          isLoading={transactionsLoading}
          error={transactionsError as Error | null}
        />

        {/* Activity Log */}
        <ActivityLog events={activity} />
      </div>
    </div>
  );
}