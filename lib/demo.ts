import { useApp } from '../state/AppContext';

// In a demo workspace, shared sample records are protected by the server (it answers 403).
// The interface uses this to label them and offer actions only on the visitor's own records.
export const useIsSample = () => {
  const { demo } = useApp();
  return (record?: { demoSessionId?: string | null } | null) => Boolean(demo && record && !record.demoSessionId);
};

export const SAMPLE_HINT = 'Sample record: protected in the demo. Try the same action on one of your own records.';
