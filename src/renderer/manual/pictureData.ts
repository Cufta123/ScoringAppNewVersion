/** The manual's pictures as data URLs, for a document that stands alone. */
import type { PictureData } from '../exports/manualDocument';
import type { AppLanguage } from '../../shared/i18n/language';
import PICTURES, { type PictureName } from './pictures';

/** As JPEG, which goes into a PDF as it is: WebP made one of 10 MB. */
const read = async (src: string): Promise<string> => {
  const picture = await createImageBitmap(await (await fetch(src)).blob());
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  const paper = canvas.getContext('2d');
  if (!paper) throw new Error('This computer could not draw the pictures.');
  paper.drawImage(picture, 0, 0);
  picture.close();
  return canvas.toDataURL('image/jpeg', 0.88);
};

// eslint-disable-next-line import/prefer-default-export
export const loadPictures = async (
  names: PictureName[],
  language: AppLanguage,
): Promise<PictureData> =>
  Object.fromEntries(
    await Promise.all(
      names.map(async (name) => [
        name,
        await read(PICTURES[language][name].src),
      ]),
    ),
  );
