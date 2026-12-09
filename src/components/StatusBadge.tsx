import type { RoomStatus } from '../types';
import { STATUS_LABEL } from '../types';

const STYLE: Record<RoomStatus, string> = {
  open: 'chip-on',
  closed: 'chip-off border-dashed',
  ordered: 'chip-off',
};

export default function StatusBadge({ status }: { status: RoomStatus }) {
  return (
    <span className={`${STYLE[status]} status-pop`}>
      {status === 'open' && <span className="size-1.5 rounded-full bg-panel" aria-hidden="true" />}
      {status === 'ordered' && <span aria-hidden="true">✓</span>}
      {STATUS_LABEL[status]}
    </span>
  );
}
