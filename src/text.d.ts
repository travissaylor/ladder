/** Word-list files are bundled as plain text by the build. */
declare module '*.txt' {
  const text: string;
  export default text;
}
