import { useId } from 'react';

export function Logo() {
  return (
    <svg width="41" height="41" viewBox="0 0 44 44" aria-hidden="true">
      <rect width="44" height="44" rx="13" fill="#1656e6" />
      <path d="M8 28a15 15 0 1 1 28 0" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M26 11 14 25h7l-2 10 12-14h-7z" fill="#ffce45" stroke="#ffce45" strokeLinejoin="round" />
    </svg>
  );
}

export function Scene() {
  const id = useId();
  const paint = (key: string) => 'url(#' + id + key + ')';
  const grad = (key: string, start: string, end: string) => (
    <linearGradient id={id + key} x2=".35" y2="1">
      <stop stopColor={start} />
      <stop offset="1" stopColor={end} />
    </linearGradient>
  );
  function windowPane(x: number, y: number, w: number, h: number, lit = true) {
    return (
      <g key={x + '-' + y} transform={'translate(' + x + ' ' + y + ')'}>
        <rect
          width={w}
          height={h}
          rx="1.5"
          fill={lit ? paint('gold') : paint('glass')}
          stroke="#1740a1"
          strokeWidth="2.5"
        />
        <path d={'M' + w / 2 + ' 0v' + h + ' M0 ' + h / 2 + 'h' + w} stroke="#2b4eab" strokeWidth="1.25" />
        <path d={'M-2 ' + (h + 1) + 'h' + (w + 4)} stroke="#486fd1" strokeWidth="3" />
      </g>
    );
  }
  const tree = (x: number, y: number, s: number) => (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}>
      <path d="M1 5Q-19 9 -18 -15Q-14 -56 0 -56T17 -12Q18 8 1 5" fill={paint('leaf')} />
      <path d="M-2 -55Q12 -51 9 -23Q10 -5 -7 4Q21 10 17 -20Q13 -56 -2 -55" fill="#054794" opacity=".4" />
      <path d="M0 22V-33 M0 -14L-7 -22M0 -8L8 -15" stroke="#112e78" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
  return (
    <svg className="scene" viewBox="0 0 510 210" fill="none" aria-hidden="true">
      <defs>
        {grad('wall', '#fff', '#9cc9ff')}
        {grad('side', '#aacdff', '#497bde')}
        {grad('roof', '#387aff', '#1942ad')}
        {grad('glass', '#53a8ff', '#1651ba')}
        {grad('gold', '#ffeb9c', '#ffac1e')}
        {grad('leaf', '#3be0ce', '#0176aa')}
        {grad('bush', '#33bcd2', '#01518d')}
      </defs>
      <g fill="#a8d7ff" opacity=".24">
        {[
          [4, 80, 24],
          [34, 95, 35],
          [74, 55, 26],
          [103, 72, 29],
          [128, 42, 35],
          [163, 100, 30],
          [287, 93, 56],
          [348, 73, 42],
          [394, 40, 24],
          [421, 79, 22],
          [446, 104, 26],
          [478, 126, 22],
        ].map(([x, y, w], i) => (
          <g key={x}>
            <path d={'M' + x + ' 193V' + y + 'h' + w + 'V193Z'} />
            {i % 3 === 1 && <path d={'M' + (x + 5) + ' ' + y + 'v-6h11v6'} />}
            {Array.from({ length: 5 }, (_, j) => (
              <rect key={j} x={x + 6} y={y + 9 + j * 10} width={w - 12} height="4" fill="#2765d7" />
            ))}
          </g>
        ))}
      </g>
      <path d="M0 166Q78 128 120 154T270 160Q337 126 380 152T510 163V210H0" fill="#326ee1" opacity=".5" />
      <g fill="#cceaff" opacity=".67">
        <path d="M83 41q-2-9 11-10q11-22 27-6q15-2 18 9q8-1 11 7Z" />
        <path d="M302 48q0-7 8-7q7-16 21-6q8-1 11 7q14 0 14 6Z" opacity=".6" />
        <path d="M2 63q4-6 11-6q9-12 18 1q12 1 14 5Z" opacity=".5" />
      </g>
      <g fill="#e0f4ff">
        {[
          [50, 24, 3],
          [190, 39, 4],
          [300, 13, 3],
          [371, 31, 5],
          [469, 59, 3],
          [438, 14, 2],
          [66, 70, 2],
        ].map(([x, y, r]) => (
          <path
            key={x}
            transform={'translate(' + x + ' ' + y + ') scale(' + r + ')'}
            d="M0-1 .24-.23 1 0 .24.23 0 1-.24.23-1 0-.24-.23Z"
          />
        ))}
      </g>
      <ellipse cx="233" cy="198" rx="214" ry="11" fill="#002580" fillOpacity=".4" />
      {tree(101, 167, 1.45)}
      {tree(366, 173, 1.13)}
      <path d="M82 187h316q40 0 52 9H40q13-9 42-9Z" fill="#6baffe" />
      <path d="M159 104H366V186H159Z" fill={paint('side')} />
      <path d="M256 110H344V186H256Z" fill={paint('wall')} />
      <path d="M264 73H352L376 121H240Z" fill={paint('roof')} />
      <path d="M238 118H376L375 125H235Z" fill="#133781" />
      <path d="M277 51H296V79H277Z" fill={paint('side')} />
      <rect x="274" y="48" width="25" height="6" rx="1" fill="#1e47a4" />
      <path d="M127 116L209 43H268L318 113H265V188H127Z" fill={paint('side')} />
      <path d="M127 111L201 46L267 108V187H127Z" fill={paint('wall')} />
      <path d="M201 44H261Q265 44 268 48L322 109H268Z" fill={paint('roof')} />
      <path d="M127 123L201 65L267 119V103L201 48L127 103Z" fill="#5b8fe9" />
      <path
        d="M115 115L201 40L280 112"
        stroke="#112f7b"
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M114 111L201 38L280 109"
        stroke="#4a9bff"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M280 108H321V115H280" fill="#0c3188" />
      <path d="M128 182H344V189H128Z" fill="#214fa3" />
      {windowPane(185, 87, 31, 28)}
      {windowPane(140, 134, 26, 31, false)}
      {windowPane(232, 134, 23, 31)}
      {windowPane(282, 136, 44, 29)}
      <path d="M181 185V132H216V185" fill={paint('glass')} stroke="#164093" strokeWidth="3" />
      <rect x="189" y="138" width="19" height="22" rx="1" fill={paint('gold')} />
      <circle cx="209" cy="171" r="2.5" fill="#ffd551" />
      <path d="M176 129H222M173 186H225M168 191H230" stroke="#578de5" strokeWidth="5" strokeLinecap="round" />
      <path d="M273 125H343" stroke="#638de0" strokeWidth="4" />
      {tree(60, 172, 0.94)}
      {tree(402, 176, 0.74)}
      <g fill={paint('bush')}>
        <path d="M69 191Q72 173 90 178Q96 157 113 167Q141 153 147 179Q169 172 172 191Z" />
        <path d="M238 191Q243 169 264 175Q272 156 294 173Q310 169 315 191Z" />
        <path d="M323 191Q327 165 347 171Q363 156 377 177Q391 174 398 191Z" />
      </g>
      <g transform="translate(22 0)">
        <circle cx="234" cy="19" r="17" fill="#d0f1ff" opacity=".18" />
        <path d="M238 6 224 22H233L230 33 244 16H235Z" fill="#ffcf49" />
      </g>
    </svg>
  );
}

export function HouseArt({ art }: { art: number }) {
  const c = ['#2858bf', '#bb5b21', '#047c85'][art % 3],
    a = ['#74a4ff', '#ffa943', '#36c3c9'][art % 3];
  return (
    <svg className={'mini art' + (art % 3)} viewBox="0 0 70 70" aria-hidden="true">
      <circle cx="51" cy="18" r="7" fill="#ffd36a" />
      <path d="M6 52h58l-4 4H10Z" fill={a} />
      <path d="M8 51V36Q12 23 17 36V51M50 50V33Q57 15 62 34V51" fill="#41b8a6" />
      <path d="M56 41V53M12 42V52" stroke="#176781" strokeWidth="2" />
      {art % 3 === 0 ? (
        <>
          <path d="M16 31L33 18L54 32V52H16Z" fill="#fff" />
          <path d="M34 18H45L58 33H50ZM42 34H54V52H42Z" fill={a} />
          <path
            d="M13 34 33 16 52 34"
            fill="none"
            stroke={c}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="5"
          />
          <path d="M29 52V39H37V52M29 27h8v7h-8" fill={c} />
          <path d="M19 38H25V45H19ZM43 38H49V45H43Z" fill="#ffb83c" />
        </>
      ) : (
        <>
          <path d="M17 52V18H44V31H54V52" fill="#fff" />
          <path d="M37 18H46V31H56V52H37" fill={a} />
          <path d="M14 19H46M26 32H57M14 52H58" stroke={c} strokeWidth="3" />
          {[22, 31].map((x) => (
            <path key={x} d={'M' + x + ' 23h5v6h-5ZM' + x + ' 36h5v6h-5Z'} fill={c} />
          ))}
          <path d="M42 38h10v6H42ZM22 46h11v6H22Z" fill={c} />
          {art % 3 === 2 && (
            <path d="M15 59q5 3 10 0t10 0 10 0 10 0" fill="none" stroke="#429bdf" strokeWidth="2" />
          )}
        </>
      )}
    </svg>
  );
}
