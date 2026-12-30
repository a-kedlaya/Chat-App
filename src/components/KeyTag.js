import { useEffect, useLayoutEffect, useRef } from 'react';

const TAG =
  'M225.6 102.2L333.5 263.4Q358 300 333.5 336.6L225.6 497.8Q200 536 174.4 497.8L66.5 336.6Q42 300 66.5 263.4L174.4 102.2Q200 64 225.6 102.2Z';
const HOLE = 'M200 99A13 13 0 1 0 200 125A13 13 0 1 0 200 99Z';
const RIM =
  'M222.8 123.1L319.3 267.6Q341 300 319.3 332.4L222.8 476.9Q200 511 177.2 476.9L80.7 332.4Q59 300 80.7 267.6L177.2 123.1';
const KEY =
  'M-12 40Q-34 30-34 6A34 34 0 0 1 34 6Q34 30 12 40V96L6 104 12 113V126L3 136 12 147V158L6 166 12 175V186L0 198-12 186ZM0-11A11 11 0 1 0 0 11 11 11 0 1 0 0-11Z';

const NAME_WIDTH = 236;
export const LONGEST_NAME = 28;

// [letter width %, type size]. Archivo can be set wide or narrow, so the name
// starts wide and is squeezed until it fits. The type only shrinks after that.
const CUTS = [[125, 72], [112, 66], [100, 62], [90, 57], [80, 53], [70, 49], [62, 46]];

function fitName(text) {
  if (!text?.getComputedTextLength) return;

  let size;
  for (const [width, cut] of CUTS) {
    size = cut;
    text.style.fontStretch = `${width}%`;
    text.style.fontSize = `${size}px`;
    if (text.getComputedTextLength() <= NAME_WIDTH) break;
  }

  const length = text.getComputedTextLength();
  if (length > NAME_WIDTH) {
    size *= NAME_WIDTH / length;
    text.style.fontSize = `${size}px`;
  }
  text.setAttribute('y', 300 + size * 0.34);
}

function KeyTag({ name, color }) {
  const nameRef = useRef(null);
  const swingRef = useRef(null);
  const lastColor = useRef(color);

  const letters = [...name];
  const label =
    letters.length > LONGEST_NAME ? `${letters.slice(0, LONGEST_NAME - 1).join('')}…` : name;

  useLayoutEffect(() => fitName(nameRef.current), [label]);

  useEffect(() => {
    document.fonts?.load('700 48px Archivo').then(() => fitName(nameRef.current));
  }, []);

  // The tag sways when it changes colour.
  useEffect(() => {
    if (lastColor.current === color) return;
    lastColor.current = color;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    swingRef.current.animate(
      [0, 3, -2, 1, 0].map((angle) => ({ transform: `rotate(${angle}deg)` })),
      { duration: 700, easing: 'ease-in-out' }
    );
  }, [color]);

  return (
    <svg className="tag" viewBox="0 0 400 600" aria-hidden="true">
      <g ref={swingRef} className="tag-swing">
        <g className="tag-key" transform="translate(224 98) rotate(-50)">
          <path className="steel" fillRule="evenodd" d={KEY} />
          <path className="tag-groove" d="M-4 48V180" />
        </g>
        <path className="tag-ring" d="M200 40a34 34 0 0 1 0 68" />
        <path className="tag-edge" fillRule="evenodd" d={TAG + HOLE} transform="translate(5 7)" />
        <path className="tag-face" fillRule="evenodd" d={TAG + HOLE} />
        <path className="tag-rim" d={RIM} />
        <path className="tag-ring" d="M200 40a34 34 0 0 0 0 68" />
        <g className="tag-print">
          <text className="tag-brand" x="200" y="212">
            Chat Rooms
          </text>
          <text ref={nameRef} className={name ? 'tag-name' : 'tag-name tag-blank'} x="200" y="318">
            {label || 'your room'}
          </text>
          <text className="tag-small">
            <tspan x="200" y="378">Lost the password?</tspan>
            <tspan x="200" y="396">Ask whoever made</tspan>
            <tspan x="200" y="414">this room.</tspan>
          </text>
        </g>
      </g>
      <circle className="tag-peg" cx="200" cy="42" r="8" />
    </svg>
  );
}

export default KeyTag;
