'use client';

import { PaymentForm } from '@/types/payment';
import { Button, Card, CardHeader, CardTitle, CardContent } from '@/components/ui';
import { PaymentComposer } from './PaymentComposer';
import { FlowStep } from './FlowStep';
import { PaymentStage } from '@/app/page';

interface DemoFlowProps {
  form: PaymentForm;
  onFormChange: (field: keyof PaymentForm, value: string) => void;
  onInject: () => void;
  onGossipRound: () => void;
  onBridgeUpload: () => void;
  onReset: () => void;
  disabled?: boolean;
  isGossipRunning?: boolean;
  isBridgeUploading?: boolean;
  stage: PaymentStage;
}

export const DemoFlow = ({
  form,
  onFormChange,
  onInject,
  onGossipRound,
  onBridgeUpload,
  onReset,
  disabled,
  isGossipRunning,
  isBridgeUploading,
  stage,
}: DemoFlowProps) => {
  const getStatus = (stepStage: PaymentStage): 'completed' | 'active' | 'pending' => {
    const stageOrder: PaymentStage[] = ['compose', 'inject', 'gossip', 'bridge', 'settled'];
    const currentIndex = stageOrder.indexOf(stage);
    const stepIndex = stageOrder.indexOf(stepStage);
    if (stepIndex < currentIndex) return 'completed';
    if (stepIndex === currentIndex) return 'active';
    return 'pending';
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>DEMO FLOW</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <FlowStep
          step={1}
          title="Compose payment"
          buttonDisabled={disabled}
          stepIndicatorSize="lg"
          status={getStatus('compose')}
        >
          <PaymentComposer form={form} onChange={onFormChange} onSubmit={onInject} disabled={disabled} />
        </FlowStep>

        <FlowStep
          step={2}
          title="Run Gossip Round"
          buttonLabel="Run Gossip Round"
          buttonIcon="refresh"
          buttonVariant="secondary"
          onButtonClick={onGossipRound}
          buttonDisabled={disabled || isGossipRunning}
          explanation="packets hop device-to-device, TTL decrements per hop"
          status={getStatus('inject')}
        />

        <FlowStep
          step={3}
          title="Bridge hits 4G"
          buttonLabel="Bridges Upload to Backend"
          buttonIcon="upload"
          buttonVariant="secondary"
          onButtonClick={onBridgeUpload}
          buttonDisabled={disabled || isBridgeUploading}
          explanation="parallel uploads — exercises idempotency"
          status={getStatus('bridge')}
        />

        <FlowStep
          step={4}
          title="Settled"
          buttonDisabled={disabled}
          status={getStatus('settled')}
        />

        <Button
          variant="danger"
          icon="trash"
          iconPosition="left"
          onClick={onReset}
          disabled={disabled}
          size="sm"
          className="w-fit"
        >
          Reset Mesh + Cache
        </Button>
      </CardContent>
    </Card>
  );
};