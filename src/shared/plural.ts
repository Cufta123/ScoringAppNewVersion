/** "1 boat", "3 boats"; `many` when it is not just an added s. */
export default function plural(
  count: number,
  one: string,
  many = `${one}s`,
): string {
  return `${count} ${count === 1 ? one : many}`;
}
