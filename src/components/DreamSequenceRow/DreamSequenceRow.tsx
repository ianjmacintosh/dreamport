import { MockupCard, type Mockup } from "./MockupCard";

import "./DreamSequenceRow.css";

export type { Mockup };

interface DreamSequenceRowProps {
  /** The milestone's place in Dream Sequence, from 1. */
  number: number;
  name: string;
  description: string;
  doneWhen: string;
  mockup: Mockup;
}

/**
 * One milestone of Dream Sequence on the landing page (#300): a huge
 * crimson numeral, the name, what you do, when it's done, and a tilted
 * mockup of that stage. Rows go in an `<ol className="dream-sequence">`;
 * the list carries the number for assistive tech, so the numeral is
 * decorative.
 */
export function DreamSequenceRow({
  number,
  name,
  description,
  doneWhen,
  mockup,
}: DreamSequenceRowProps) {
  return (
    <li className="dream-sequence-row">
      <span className="dream-sequence-numeral" aria-hidden="true">
        {number}
      </span>
      <div className="dream-sequence-text">
        <h3>{name}</h3>
        <p>{description}</p>
        <p>
          <strong>Done when:</strong> {doneWhen}
        </p>
      </div>
      <MockupCard mockup={mockup} />
    </li>
  );
}

export default DreamSequenceRow;
