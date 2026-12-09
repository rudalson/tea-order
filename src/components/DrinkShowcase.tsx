import { useRef, useState } from 'react';

const drinks = [
  { name: '아이스 카페 라떼', image: 'iced-latte', tint: '#e9c293' },
  { name: '따뜻한 카페 라떼', image: 'hot-latte', tint: '#ead2a8' },
  { name: '자몽 허니 블랙 티', image: 'grapefruit-tea', tint: '#eeb98e' },
];

const slots = ['center', 'right', 'left'];

export default function DrinkShowcase() {
  const [active, setActive] = useState(0);
  const swipeStart = useRef<number | null>(null);

  function step(change: number) {
    setActive((index) => (index + change + drinks.length) % drinks.length);
  }

  return (
    <figure className="drink-showcase" aria-label="대표 음료" aria-roledescription="캐러셀">
      <div
        className="drink-stage"
        aria-hidden="true"
        onPointerMove={(event) => {
          if (event.pointerType !== 'mouse') return;
          const stage = event.currentTarget;
          const bounds = stage.getBoundingClientRect();
          stage.style.setProperty('--drift-x', `${((event.clientX - bounds.left) / bounds.width - 0.5) * 22}px`);
          stage.style.setProperty('--drift-y', `${((event.clientY - bounds.top) / bounds.height - 0.5) * 14}px`);
        }}
        onPointerLeave={(event) => {
          event.currentTarget.style.removeProperty('--drift-x');
          event.currentTarget.style.removeProperty('--drift-y');
          swipeStart.current = null;
        }}
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') swipeStart.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (swipeStart.current === null) return;
          const distance = event.clientX - swipeStart.current;
          swipeStart.current = null;
          if (Math.abs(distance) >= 36) step(distance < 0 ? 1 : -1);
        }}
        onPointerCancel={() => {
          swipeStart.current = null;
        }}
      >
        {drinks.map((drink, index) => (
          <div
            key={drink.image}
            className="drink-halo"
            data-active={index === active}
            style={{ backgroundColor: drink.tint }}
          />
        ))}
        <div className="drink-ring" />
        <div className="drink-shadow" />
        <div className="drink-art">
          {drinks.map((drink, index) => (
            <div
              key={drink.image}
              className="drink-slot"
              data-slot={slots[(index - active + drinks.length) % drinks.length]}
            >
              <picture>
                <source media="(max-width: 47.99rem)" srcSet={`/${drink.image}-mobile.webp`} />
                <img
                  className="drink-product"
                  src={`/${drink.image}.webp`}
                  alt=""
                  width="760"
                  height="760"
                  draggable={false}
                  fetchPriority={index === 0 ? 'high' : 'low'}
                  decoding={index === 0 ? 'auto' : 'async'}
                />
              </picture>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="drink-caption">
        <button type="button" className="carousel-button" onClick={() => step(-1)} aria-label="이전 음료">
          <span aria-hidden="true">←</span>
        </button>
        <div className="drink-name" aria-live="polite">
          <span key={active}>{drinks[active].name}</span>
        </div>
        <button type="button" className="carousel-button" onClick={() => step(1)} aria-label="다음 음료">
          <span aria-hidden="true">→</span>
        </button>
      </figcaption>
    </figure>
  );
}
