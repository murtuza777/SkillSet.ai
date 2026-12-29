import type { ReactNode } from "react";

import type { PersonId } from "@/classroom/cast";

export type Mood = "calm" | "talking" | "laughing" | "thinking";

const INK = "#1d2b3a";

interface Look {
  skin: string;
  top: string;
  hair: string;
  /** Hair that falls behind the head. */
  behind?: ReactNode;
  /** Hairline, drawn over the face. */
  fringe: ReactNode;
  /** The head seen from the back. Teachers never turn away. */
  back?: ReactNode;
  /** Collar, stripes, scarf: anything on the clothes. */
  clothes?: ReactNode;
  /** Glasses, pencils, beards: anything on the face. */
  extras?: ReactNode;
}

const looks: Record<PersonId, Look> = {
  zoya: {
    skin: "#c68a5c",
    top: "#f2b134",
    hair: "#2b1c17",
    behind: <path d="M28 52C24 14 96 14 92 52L95 98C86 104 78 101 77 94H43C42 101 34 104 25 98Z" />,
    fringe: <path d="M34 50C32 24 88 24 86 50C79 44 70 40 64 32C56 41 43 43 34 50Z" />,
    back: (
      <>
        <path d="M30 50C26 16 94 16 90 50L94 100C82 108 38 108 26 100Z" />
        <path d="M33 42C40 24 80 24 87 42" fill="none" stroke="#d8432e" strokeWidth="5" />
      </>
    ),
    clothes: <path d="M47 91L60 104L73 91" fill="#fff" />,
    extras: (
      <>
        <path d="M35 38C42 22 78 22 85 38" fill="none" stroke="#d8432e" strokeWidth="5" />
        <g fill="rgba(255,255,255,.35)" strokeWidth="2">
          <circle cx="49.5" cy="55" r="8.5" />
          <circle cx="70.5" cy="55" r="8.5" />
        </g>
        <path d="M58 54Q60 52 62 54" fill="none" strokeWidth="2" />
      </>
    ),
  },
  kabir: {
    skin: "#a86c43",
    top: "#e4572e",
    hair: "#1f1512",
    fringe: (
      <path d="M33 50C25 34 34 22 44 26C44 13 58 12 61 21C68 11 82 15 80 26C92 26 93 42 87 50C84 43 79 41 74 43C70 38 64 39 60 42C54 37 47 40 44 44C40 42 36 45 33 50Z" />
    ),
    back: (
      <path d="M33 60C24 38 32 22 43 26C44 13 58 12 61 21C68 11 82 15 81 26C93 27 95 44 87 60C82 80 38 80 33 60Z" />
    ),
    clothes: (
      <>
        <path d="M44 92Q60 110 76 92" fill="#c94420" />
        <path d="M55 101V116M65 101V116" fill="none" stroke="#fff" strokeWidth="2.4" />
      </>
    ),
    extras: <path d="M72 44L81 42" fill="none" strokeWidth="2.6" />,
  },
  tunde: {
    skin: "#8d5a37",
    top: "#3f9b67",
    hair: "#17110e",
    fringe: (
      <path d="M32 50C22 40 28 26 38 24C42 14 54 14 60 18C68 13 80 16 83 25C94 28 97 42 88 50C86 42 80 38 60 38C40 38 34 42 32 50Z" />
    ),
    back: (
      <path d="M32 58C20 44 26 26 38 24C42 14 54 14 60 18C68 13 80 16 83 25C95 28 99 46 88 58C82 80 38 80 32 58Z" />
    ),
    clothes: <path d="M46 91Q60 103 74 91L71 97Q60 107 49 97Z" fill="#2c7a4e" />,
  },
  mei: {
    skin: "#f1c9a5",
    top: "#4aa3b5",
    hair: "#22222b",
    behind: <path d="M29 50C25 14 95 14 91 50L94 80C86 85 79 82 79 74H41C41 82 34 85 26 80Z" />,
    fringe: <path d="M34 51V40C37 20 83 20 86 40V51C78 47 42 47 34 51Z" />,
    back: (
      <>
        <path d="M30 50C26 15 94 15 90 50L94 81C82 88 38 88 26 81Z" />
        <path d="M37 41L18 32" fill="none" stroke="#f2b134" strokeWidth="5" />
      </>
    ),
    clothes: (
      <>
        <path d="M42 93V128M78 93V128" fill="none" stroke="#2c7484" strokeWidth="7" />
        <path d="M42 112H78V130H42Z" fill="#2c7484" />
      </>
    ),
    extras: <path d="M80 40L99 31" fill="none" stroke="#f2b134" strokeWidth="5" />,
  },
  rao: {
    skin: "#b47a4e",
    top: "#8b3f6b",
    hair: "#33211c",
    behind: <circle cx="60" cy="15" r="12" />,
    fringe: <path d="M33 52C29 24 54 21 60 27C66 21 91 24 87 52C83 40 72 36 60 29C48 36 37 40 33 52Z" />,
    clothes: (
      <>
        <path d="M40 94Q60 112 80 94L84 97Q62 124 36 97Z" fill="#f2b134" />
        <path d="M76 100C84 108 86 118 85 131H98C99 116 94 104 84 97Z" fill="#f2b134" />
      </>
    ),
    extras: (
      <g fill="#f2b134" strokeWidth="1.6">
        <circle cx="34" cy="65" r="3" />
        <circle cx="86" cy="65" r="3" />
      </g>
    ),
  },
  bex: {
    skin: "#e9b189",
    top: "#2f6fb0",
    hair: "#b5582a",
    behind: <path d="M74 24C92 4 112 20 104 44C101 56 92 58 90 50C94 40 88 30 76 32Z" />,
    fringe: <path d="M34 48C32 20 88 20 86 48C82 38 74 33 60 33C46 33 38 38 34 48Z" />,
    clothes: (
      <>
        <path d="M60 95V130" fill="none" stroke="#fff" strokeWidth="3" />
        <path d="M24 107L34 131M96 107L86 131" fill="none" stroke="#fff" strokeWidth="5" />
        <path d="M49 91L58 112M71 91L62 112" fill="none" strokeWidth="1.8" />
        <path d="M54 111H66V118A6 6 0 0 1 54 118Z" fill="#d9dee3" />
      </>
    ),
    extras: <path d="M35 42C44 34 76 34 85 42" fill="none" stroke="#fff" strokeWidth="5" />,
  },
  lindqvist: {
    skin: "#f0c8ac",
    top: "#6d6455",
    hair: "#a9adb0",
    fringe: <path d="M32 54C26 36 33 21 50 22C66 14 91 22 88 54C86 44 82 38 74 37C62 41 48 33 41 41C36 43 34 48 32 54Z" />,
    clothes: (
      <>
        <path d="M48 91L60 108L72 91" fill="#fff" />
        <path d="M60 104L55 110L60 131L65 110Z" fill="#234a3f" />
        <path d="M46 91L52 131H34L30 100ZM74 91L68 131H86L90 100Z" fill="#574f43" />
      </>
    ),
    extras: (
      <>
        <path
          d="M34 60C35 92 85 92 86 60C82 68 76 67 71 64C65 61 55 61 49 64C44 67 38 68 34 60Z"
          fill="#c3c7c9"
        />
        <g fill="rgba(255,255,255,.35)" strokeWidth="2">
          <rect x="40.5" y="48" width="17" height="12" rx="3" />
          <rect x="62.5" y="48" width="17" height="12" rx="3" />
        </g>
        <path d="M57.5 53H62.5" strokeWidth="2" />
      </>
    ),
  },
};

function Face({ mood }: { mood: Mood }) {
  return (
    <>
      <g className="person-eyes" strokeWidth="2.6" fill="none">
        {mood === "laughing" ? (
          <path d="M45.5 57Q49.5 51.5 53.5 57M66.5 57Q70.5 51.5 74.5 57" />
        ) : (
          <g fill={INK} stroke="none">
            <circle cx="49.5" cy={mood === "thinking" ? 53 : 55} r="3" />
            <circle cx="70.5" cy={mood === "thinking" ? 53 : 55} r="3" />
          </g>
        )}
      </g>
      <path d="M59 59Q57 64 61 64" fill="none" strokeWidth="1.8" />
      {mood === "talking" ? (
        <ellipse className="person-mouth" cx="60" cy="71" rx="5.5" ry="4.5" fill="#6d1f1f" strokeWidth="1.8" />
      ) : mood === "laughing" ? (
        <path d="M50 68Q60 72 70 68Q68 80 60 80Q52 80 50 68Z" fill="#6d1f1f" strokeWidth="1.8" />
      ) : mood === "thinking" ? (
        <path d="M55 72H64" fill="none" strokeWidth="2.2" />
      ) : (
        <path d="M52 69.5Q60 76 68 69.5" fill="none" strokeWidth="2.2" />
      )}
    </>
  );
}

const Body = ({ look }: { look: Look }) => (
  <>
    <path d="M12 134C12 106 34 97 49 91H71C86 97 108 106 108 134Z" fill={look.top} />
    <path d="M50 76H70V92Q60 102 50 92Z" fill={look.skin} />
  </>
);

const Drawing = ({ children, className }: { children: ReactNode; className?: string }) => (
  <svg
    viewBox="0 0 120 132"
    className={className}
    stroke={INK}
    strokeWidth="2.4"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden
  >
    {children}
  </svg>
);

export function Portrait({ id, mood = "calm", className }: { id: PersonId; mood?: Mood; className?: string }) {
  const look = looks[id];

  return (
    <Drawing className={className}>
      <g fill={look.hair}>{look.behind}</g>
      <Body look={look} />
      {look.clothes}
      <g fill={look.skin}>
        <circle cx="34" cy="57" r="5.5" />
        <circle cx="86" cy="57" r="5.5" />
        <path d="M34 50C34 26 86 26 86 50V60C86 76 74 86 60 86C46 86 34 76 34 60Z" />
      </g>
      <g fill={look.hair}>{look.fringe}</g>
      {look.extras}
      <Face mood={mood} />
    </Drawing>
  );
}

export function PersonFromBehind({ id, className }: { id: PersonId; className?: string }) {
  const look = looks[id];

  return (
    <Drawing className={className}>
      <Body look={look} />
      <g fill={look.skin}>
        <circle cx="34" cy="57" r="5.5" />
        <circle cx="86" cy="57" r="5.5" />
      </g>
      <g fill={look.hair}>{look.back}</g>
    </Drawing>
  );
}

/** The arm that writes on the board. Sits next to a teacher's portrait in the same coordinates. */
export function WritingArm({ id, className }: { id: PersonId; className?: string }) {
  const look = looks[id];

  return (
    <Drawing className={className}>
      <path d="M100 124Q126 118 126 84" fill="none" strokeWidth="21" />
      <path d="M100 124Q126 118 126 84" fill="none" stroke={look.top} strokeWidth="16.5" />
      <path d="M130 70L138 54" stroke="#fff" strokeWidth="5" />
      <circle cx="127" cy="76" r="9" fill={look.skin} />
    </Drawing>
  );
}
