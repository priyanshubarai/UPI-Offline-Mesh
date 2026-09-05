'use client';

import { useState, useCallback, useEffect } from 'react';
import { Globe } from '@phosphor-icons/react';
import { Badge } from '@/components/ui';
import { MeshDevices } from '@/components/mesh';
import { AccountBalances } from '@/components/accounts';
import { DemoFlow } from '@/components/payment';
import { TransactionLedger } from '@/components/transactions';
import { ActivityLog } from '@/components/activity';
import { PaymentForm } from '@/types';
import { initialPaymentForm } from '@/lib/mockData';
import { hashPin } from '@/lib/utils/crypto';
import { MeshPacket } from '@/api/types';
import { useDevices, useActivity, useMeshActions, useMeshStore } from '@/lib/store/meshStore';
import { useAccounts, useTransactions } from '@/lib/query/hooks';
import { useSendDemoPayment, useIngestPacket } from '@/lib/query/hooks';

export type PaymentStage = 'compose' | 'inject' | 'gossip' | 'bridge' | 'settled';

export default function Dashboard() {
  const [paymentForm, setPaymentForm] = useState<PaymentForm>(initialPaymentForm);
  const [isGossipRunning, setIsGossipRunning] = useState(false);
  const [stage, setStage] = useState<PaymentStage>('compose');

  const [injectLock, setInjectLock] = useState(false);

  const devices = useDevices();
  const activity = useActivity();
  const { 
    resetMesh, 
    addActivity, 
    markPacketUploaded, 
    clearUploadedPackets,
    startConnectivitySimulator,
    stopConnectivitySimulator,
    get4GStatus,
  } = useMeshActions();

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

  const sendDemoPaymentMutation = useSendDemoPayment({
    onSuccess: () => setStage('gossip'),
    onError: () => setStage('compose'),
  });
  const ingestPacketMutation = useIngestPacket({
    onSuccess: () => setStage('settled'),
    onError: () => setStage('bridge'),
  });

  const isInjecting = sendDemoPaymentMutation.isPending;
  const isUploading = ingestPacketMutation.isPending;
  const isDisabled = isGossipRunning || isInjecting || isUploading || injectLock;

  useEffect(() => {
    startConnectivitySimulator();
    return () => stopConnectivitySimulator();
  }, [startConnectivitySimulator, stopConnectivitySimulator]);

  const handleFormChange = useCallback((field: keyof PaymentForm, value: string) => {
    setPaymentForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleInject = useCallback(async () => {
    if (injectLock) return;
    setInjectLock(true);

    try {
      const amount = parseFloat(paymentForm.amount);
      if (isNaN(amount) || amount <= 0) return;

      const pinHash = await hashPin(paymentForm.pin);

      addActivity(`Payment packet created: ${paymentForm.sender} → ${paymentForm.receiver} (₹${amount})`);

      setStage('inject');

      sendDemoPaymentMutation.mutate({
        senderVpa: paymentForm.sender,
        receiverVpa: paymentForm.receiver,
        amount,
        pinHash,
      });
    } finally {
      setInjectLock(false);
    }
  }, [paymentForm, addActivity, sendDemoPaymentMutation, injectLock]);

  const handleGossipRound = useCallback(() => {
    if (isGossipRunning) return;
    setIsGossipRunning(true);
    setStage('gossip');
    addActivity('Gossip round started');

    const hasMore = useMeshStore.getState().gossipFullCycle();
    
    setIsGossipRunning(false);
    if (!hasMore) {
      setStage('bridge');
    }
  }, [isGossipRunning, addActivity]);

  const handleBridgeUpload = useCallback(() => {
    const { getPackets, devices, uploadedPacketIds } = useMeshStore.getState();
    const fourGStatus = get4GStatus();
    
    if (!fourGStatus.hasAny) {
      addActivity('No 4G-connected device available for bridge upload');
      return;
    }
    
    const packetsToUpload: { packet: MeshPacket; bridgeDeviceId: string }[] = [];
    
    for (const device of devices) {
      if (!device.has4G) continue;
      const devicePackets = getPackets(device.id);
      for (const packet of devicePackets) {
        if (!uploadedPacketIds.includes(packet.packetId)) {
          packetsToUpload.push({ packet, bridgeDeviceId: device.id });
        }
      }
    }
    
    if (packetsToUpload.length === 0) {
      addActivity('No new packets at 4G devices to upload');
      return;
    }
    
    setStage('bridge');
    
    packetsToUpload.forEach(({ packet, bridgeDeviceId }) => {
      ingestPacketMutation.mutate({
        packet,
        bridgeNodeId: bridgeDeviceId,
        hopCount: 5 - packet.ttl,
      });
      markPacketUploaded(packet.packetId);
    });
  }, [ingestPacketMutation, markPacketUploaded, addActivity, get4GStatus]);

  const handleReset = useCallback(() => {
    resetMesh();
    clearUploadedPackets();
    setPaymentForm(initialPaymentForm);
    setStage('compose');
  }, [resetMesh, clearUploadedPackets]);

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
          stage={stage}
        />

        {/* Two Column Area */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <MeshDevices devices={devices} />
          <AccountBalances
            accounts={accounts || []}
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