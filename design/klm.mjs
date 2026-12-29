// Keystroke-Level Model: turns the steps in klm.json into times.

/** A capital letter needs Shift and the letter. */
export const keyPresses = (text) =>
  [...text].length + (text.match(/[A-Z]/g)?.length ?? 0);

const round = (seconds) => Math.round(seconds * 100) / 100;

function readOperator(token, { operators, responses, typed }) {
  const [key, name] = token.split(":");
  if (key === "R") {
    const seconds = responses[name]?.seconds;
    if (typeof seconds !== "number")
      throw new Error(`No response time for ${name}`);
    return { label: "R", seconds };
  }
  if (!operators[key]) throw new Error(`Unknown operator ${key}`);
  const times = name ? keyPresses(typed[name]) : 1;
  return {
    label: times === 1 ? key : `${times}${key}`,
    seconds: operators[key].seconds * times,
  };
}

export function calculate(data) {
  return data.methods.map((method) => {
    const steps = method.blocks
      .flatMap((block) => data.blocks[block])
      .map(({ step, ops }) => {
        const parts = ops.split(" ").map((token) => readOperator(token, data));
        const seconds = parts.reduce((sum, part) => sum + part.seconds, 0);
        return {
          step,
          label: parts.map((part) => part.label).join(" + "),
          seconds: round(seconds),
        };
      });
    return {
      ...method,
      steps,
      total: round(steps.reduce((sum, step) => sum + step.seconds, 0)),
    };
  });
}
