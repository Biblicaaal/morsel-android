export function Art({ name }: { name: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      className="art"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'Protein' && (
        <g transform="rotate(-28 32 32)">
          <path fill="#ca523a" d="M4 28Q6 11 25 10q32 2 35 26-6 21-22 15L14 46Q4 43 4 28" />
          <path
            fill="#ff8470"
            stroke="#ffc6ab"
            strokeWidth="4"
            d="M6 26C6 6 37 4 54 24c12 15-6 27-20 20C21 37 6 47 6 26Z"
          />
          <ellipse cx="22" cy="25" rx="7" ry="6" fill="#ffe8c5" />
          <path d="M31 13q1 10 10 13-5 7 0 17m0-17 11 1" stroke="#ffcfad" strokeWidth="3" />
        </g>
      )}
      {name === 'Carbs' && (
        <g fill="#f2ae2e" transform="rotate(38 32 32)">
          <path d="M32 60V22" stroke="#d98f21" strokeWidth="4" />
          <path d="M32 23c-9-8-6-16 0-22 8 10 7 15 0 22" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={'translate(0 ' + i * 12 + ')'}>
              <path d="M30 31q-16-2-15-16 13 2 15 16" />
              <path d="M34 31q16-2 15-16-13 2-15 16" fill="#ffca4d" />
            </g>
          ))}
        </g>
      )}
      {name === 'Fat' && (
        <g transform="rotate(32 32 32)">
          <path d="M17 16Q20 2 32 2q13 0 16 16l6 21a22 21 0 1 1-44-1Z" fill="#3c8547" />
          <path d="M18 16Q22 3 32 4q11 0 14 13l4 18a19 19 0 1 1-37 0Z" fill="#add94d" />
          <ellipse cx="32" cy="35" rx="15" ry="17" fill="#e4ec83" />
          <circle cx="32" cy="37" r="11" fill="#aa5827" />
          <circle cx="29" cy="34" r="6" fill="#cd7839" />
        </g>
      )}
      {name === 'Breakfast' && (
        <g transform="rotate(-13 32 32)">
          <path d="M9 30C-2 16 11 6 30 6s33 10 23 24v19q0 9-10 9H17q-8 0-8-8Z" fill="#b9612b" />
          <path d="M12 29C0 16 16 9 30 9s28 6 20 19v19q0 6-7 6H18q-6 0-6-6Z" fill="#f5b051" />
          <path
            d="M15 30C10 19 24 12 32 18 46 11 50 26 45 33c6 13-8 18-16 14-14 3-19-9-14-17"
            fill="#fffcec"
          />
          <circle cx="31" cy="32" r="10" fill="#ffad0a" />
          <path d="M26 29q1-3 5-3" stroke="#ffe97a" strokeWidth="3" />
        </g>
      )}
      {name === 'Lunch' && (
        <g>
          <path fill="#4d9a40" d="M13 36Q-5 24 13 20q-4-15 12-7 9-19 17 1 17-5 12 12l-5 11Z" />
          <path fill="#9ccc46" d="M7 33q-6-12 7-11 10-7 16 6 13-22 20-6 14 2 5 14Z" />
          <circle cx="19" cy="27" r="8" fill="#f95434" />
          <circle cx="41" cy="25" r="9" fill="#27824a" />
          <circle cx="41" cy="25" r="7" fill="#d7ee8e" />
          <path d="m39 23 1 1m4 2-1 1" stroke="#9ccc46" strokeWidth="3" />
          <path d="M4 31h56Q57 56 32 56T4 31" fill="#4c97ad" />
          <path d="M5 31h45Q44 55 23 54 7 49 5 31" fill="#81c6c7" />
          <path d="M4 32h56" stroke="#31677b" strokeWidth="4" />
        </g>
      )}
      {name === 'Dinner' && (
        <g transform="rotate(-12 32 32)">
          <path
            fill="#faf0d0"
            stroke="#d5ad78"
            strokeWidth="2.6"
            d="m31 40-15 9q0 12-7 8-3-1-3-6-10-7 5-9l13-12Z"
          />
          <path d="M14 33C22 12 36 2 51 13c15 14 1 36-25 34-5-1-13-8-12-14" fill="#b75c27" />
          <path d="M14 32C29 2 52 5 54 23q-4 14-33 20-8-5-7-11" fill="#ef8a38" />
          <path d="m28 23 9 8m-1-14 9 7" stroke="#b45928" strokeWidth="4" />
        </g>
      )}
      {name === 'Snacks' && (
        <g transform="rotate(16 32 32)">
          <path fill="#ff5c48" d="M8 24q2-13 23-9 24-5 24 11-5 30-24 33Q14 58 8 24" />
          <path
            fill="#368454"
            d="M31 16Q20 4 13 9l6 9-8 5 16-1 6 8 4-9 14-1-8-5 5-9q-8 0-16 9l-3-12-4 1Z"
          />
          <path
            stroke="#ffd790"
            strokeWidth="3"
            d="m18 30 1 2m9 3v2m13-8-1 2m-6 13-1 2m-11-4 1 2m22-8-1 2"
          />
        </g>
      )}
    </svg>
  )
}
