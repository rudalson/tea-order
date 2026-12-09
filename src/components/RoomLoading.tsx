import SiteHeader from './SiteHeader';

export default function RoomLoading({ failed = false }: { failed?: boolean }) {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="card mx-auto mt-8 max-w-md py-8 text-center text-muted">
        {failed ? (
          <>
            <p role="alert">주문 방 화면을 불러오지 못했어요.</p>
            <button type="button" className="btn-primary mt-4" onClick={() => window.location.reload()}>
              다시 시도
            </button>
          </>
        ) : (
          <p role="status" className="flex items-center justify-center gap-2">
            <span className="button-spinner" aria-hidden="true" />
            주문 방을 불러오는 중…
          </p>
        )}
      </main>
    </div>
  );
}
