import { Link } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader';

export default function NotFoundPage({ message = '페이지를 찾을 수 없어요.' }: { message?: string }) {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="dashboard-frame mx-auto mt-12 max-w-lg sm:mt-20">
        <section className="card py-9 text-center sm:py-12">
          <h1 className="mb-5 text-xl font-semibold leading-relaxed tracking-tight sm:text-2xl">{message}</h1>
          <Link to="/" className="btn-primary">새 주문 방 만들기 <span aria-hidden="true">↗</span></Link>
        </section>
      </main>
    </div>
  );
}
