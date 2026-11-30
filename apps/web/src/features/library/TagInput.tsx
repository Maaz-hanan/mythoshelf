import { useId, useState } from "react";
import { Button } from "../../components/ui/Button";
import { useTags } from "./queries";

const MAX_TAGS = 20;
const MAX_LENGTH = 30;

type Props = {
  value: string[]; // tag names
  onChange: (names: string[]) => void;
  error?: string;
};

/** Free-text tags: type a name and press Enter (or comma, or the Add button). Tags you used before are suggested. */
export function TagInput({ value, onChange, error }: Props) {
  const tags = useTags();
  const listId = useId();
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string>();

  const commit = () => {
    const name = draft.trim().replace(/\s+/g, " ");
    if (!name) return;
    if (name.length > MAX_LENGTH) {
      setProblem(`A tag can have at most ${MAX_LENGTH} characters.`);
      return;
    }
    if (value.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
      setDraft(""); // already there: nothing to add
      setProblem(undefined);
      return;
    }
    if (value.length >= MAX_TAGS) {
      setProblem(`You can add at most ${MAX_TAGS} tags.`);
      return;
    }
    onChange([...value, name]);
    setDraft("");
    setProblem(undefined);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <label htmlFor={`${listId}-input`} className="block text-sm font-medium">
            Tags
          </label>
          <input
            id={`${listId}-input`}
            list={listId}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault(); // Enter here must not submit the whole title form
                commit();
              }
            }}
            aria-describedby={`${listId}-hint`}
            className="w-56 rounded-control border border-line bg-canvas px-3 py-2 text-ink"
          />
          <datalist id={listId}>
            {tags.data?.map((tag) => (
              <option key={tag.id} value={tag.name} />
            ))}
          </datalist>
        </div>
        <Button variant="secondary" onClick={commit} disabled={draft.trim() === ""}>
          Add tag
        </Button>
      </div>
      <p id={`${listId}-hint`} className="text-sm text-ink-muted">
        Press Enter to add. Up to {MAX_TAGS} tags of {MAX_LENGTH} characters.
      </p>

      {value.length > 0 && (
        <ul aria-label="Chosen tags" className="flex flex-wrap gap-2">
          {value.map((name) => (
            <li
              key={name}
              className="inline-flex items-center gap-1 rounded-control border border-line bg-surface-raised px-2 py-1 text-sm"
            >
              {name}
              <button
                type="button"
                aria-label={`Remove tag ${name}`}
                onClick={() => onChange(value.filter((existing) => existing !== name))}
                className="px-1 text-ink-muted hover:text-ink"
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(problem || error) && (
        <p role="alert" className="text-sm text-bad">
          {problem ?? error}
        </p>
      )}
    </div>
  );
}
