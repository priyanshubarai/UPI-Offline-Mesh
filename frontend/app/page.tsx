'use client';

import { useState, useCallback } from 'react';
import { Globe } from '@phosphor-icons/react';
import { Badge } from '@/components/ui';
import { MeshDevices } from '@/components/mesh';
import { AccountBalances } from '@/components/accounts';
import { DemoFlow } from '@/components/payment';
import { TransactionLedger } from '@/components/transactions';
import { ActivityLog } from '@/components/activity';
import {
  Device,
  Account,
  Transaction,
  ActivityEvent,
  PaymentForm,
} from '@/types';
import {
  initialDevices,
  initialAccounts,
  initialTransactions,
  initialActivityEvents,
  initialPaymentForm,
  formatTimestamp,
  GOSSIP_PATH,
} from '@/lib/mockData';

export default function Dashboard() {
  const [devices, setDevices] = useState<Device[]>(initialDevices);
  const [accounts] = useState<Account[]>(initialAccounts);
  const [transactions, setTransactions] = useState<Transaction[]>(initialTransactions);
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>(initialActivityEvents);
  const [paymentForm, setPaymentForm] = useState<PaymentForm>(initialPaymentForm);
  const [isGossipRunning, setIsGossipRunning] = useState(false);
  const [isBridgeUploading, setIsBridgeUploading] = useState(false);
  const [nextTransactionId, setNextTransactionId] = useState(1);

  const addActivityEvent = useCallback((message: string) => {
    setActivityEvents((prev) => [...prev, { timestamp: formatTimestamp(), message }]);
  }, []);

  const updateDevicePacketCount = useCallback((deviceName: string, count: number) => {
    setDevices((prev) =>
      prev.map((d) => (d.name === deviceName ? { ...d, packetCount: count } : d))
    );
  }, []);

  const handleFormChange = useCallback((field: keyof PaymentForm, value: string) => {
    setPaymentForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleInject = useCallback(() => {
    const amount = parseFloat(paymentForm.amount);
    if (isNaN(amount) || amount <= 0) return;

    addActivityEvent(`Payment packet created: ${paymentForm.sender} → ${paymentForm.receiver} (₹${amount})`);
    addActivityEvent(`Packet injected into ${paymentForm.sender}`);

    updateDevicePacketCount(paymentForm.sender, 1);
  }, [paymentForm, addActivityEvent, updateDevicePacketCount]);

  const handleGossipRound = useCallback(() => {
    if (isGossipRunning) return;

    setIsGossipRunning(true);
    addActivityEvent('Gossip round started');

    let currentPacketCount = 0;
    const senderDevice = devices.find((d) => d.name === paymentForm.sender);
    if (senderDevice) {
      currentPacketCount = senderDevice.packetCount;
    }

let step = 0;
      const interval = setInterval(() => {
        if (step < GOSSIP_PATH.length) {
          const deviceName = GOSSIP_PATH[step];

        if (deviceName === paymentForm.sender) {
          addActivityEvent(`Packet forwarded to ${deviceName}`);
          updateDevicePacketCount(deviceName, currentPacketCount + 1);
        } else {
          addActivityEvent(`Packet forwarded to ${deviceName}`);
          updateDevicePacketCount(deviceName, 1);
        }

        step++;
      } else {
        clearInterval(interval);
        setIsGossipRunning(false);
        addActivityEvent('Packet reached phone-bridge');
      }
    }, 300);
  }, [isGossipRunning, paymentForm.sender, devices, addActivityEvent, updateDevicePacketCount]);

  const handleBridgeUpload = useCallback(() => {
    if (isBridgeUploading) return;

    setIsBridgeUploading(true);
    addActivityEvent('Bridge uploaded packet');

    setTimeout(() => {
      const amount = parseFloat(paymentForm.amount);
      const newTransaction: Transaction = {
        id: nextTransactionId,
        senderVpa: paymentForm.sender,
        receiverVpa: paymentForm.receiver,
        amount,
        status: 'SETTLED',
        bridgeNodeId: 'phone-bridge',
        hopCount: GOSSIP_PATH.length,
        settledAt: formatTimestamp(),
      };

      setTransactions((prev) => [...prev, newTransaction]);
      setNextTransactionId((prev) => prev + 1);

      updateDevicePacketCount('phone-bridge', 1);
      addActivityEvent('Payment settled successfully');
      setIsBridgeUploading(false);
    }, 500);
  }, [isBridgeUploading, paymentForm, nextTransactionId, addActivityEvent, updateDevicePacketCount]);

  const handleReset = useCallback(() => {
    setDevices(initialDevices);
    setTransactions(initialTransactions);
    setActivityEvents(initialActivityEvents);
    setPaymentForm(initialPaymentForm);
    setNextTransactionId(1);
    addActivityEvent('Mesh and cache reset');
  }, [addActivityEvent]);

  const isDisabled = isGossipRunning || isBridgeUploading;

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
          isBridgeUploading={isBridgeUploading}
        />

        {/* Two Column Area */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <MeshDevices devices={devices} />
          <AccountBalances accounts={accounts} idempotencyCacheEntries={transactions.length} />
        </div>

        {/* Transaction Ledger */}
        <TransactionLedger transactions={transactions} />

        {/* Activity Log */}
        <ActivityLog events={activityEvents} />
      </div>
    </div>
  );
}