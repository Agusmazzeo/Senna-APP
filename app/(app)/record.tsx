import React from 'react';
import { PermissionGate } from '@features/camera/components/PermissionGate';
import { RecordScreen } from '@features/recording/components/RecordScreen';

export default function RecordPage() {
  return (
    <PermissionGate>
      <RecordScreen />
    </PermissionGate>
  );
}
