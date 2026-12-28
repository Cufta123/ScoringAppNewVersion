/** A picture of the manual, and where on it the number of a step goes. */
export interface ManualPicture {
  src: string;
  width: number;
  height: number;
  /** In percent of the picture. */
  marks: {
    step: number;
    left: number;
    top: number;
    width: number;
    height: number;
  }[];
}

const picture = (
  src: string,
  width: number,
  height: number,
  ...marks: [step: number, l: number, t: number, w: number, h: number][]
): ManualPicture => ({
  src,
  width,
  height,
  marks: marks.map(([step, l, t, w, h]) => ({
    step,
    left: l,
    top: t,
    width: w,
    height: h,
  })),
});

export default picture;
