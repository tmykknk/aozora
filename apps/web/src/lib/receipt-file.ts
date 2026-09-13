import { MAX_RECEIPT_BYTES } from '@aozora/shared';

export interface PreparedReceipt {
  blob: Blob;
  fileExtension: 'pdf' | 'jpg';
}

export async function prepareReceiptFile(file: File): Promise<PreparedReceipt> {
  if (file.size === 0) throw new Error('空のファイルはアップロードできません');
  if (file.size > MAX_RECEIPT_BYTES) throw new Error('ファイルは10MiB以下を選択してください');

  // PDFは変換せず、JPEG/PNGだけを画像処理の対象にする。
  const extension = file.name.split('.').pop()?.toLowerCase();
  const mimeType =
    file.type ||
    (extension === 'pdf'
      ? 'application/pdf'
      : extension === 'png'
        ? 'image/png'
        : extension === 'jpg' || extension === 'jpeg'
          ? 'image/jpeg'
          : '');
  if (mimeType === 'application/pdf') return { blob: file, fileExtension: 'pdf' };
  if (!['image/jpeg', 'image/png'].includes(mimeType)) {
    throw new Error('JPEG・PNG画像またはPDFを選択してください');
  }

  // カメラ画像を読み込み、縦横比を維持したまま長辺を最大2000pxにする。
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('画像を読み込めませんでした'));
      image.src = url;
    });
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('画像サイズが無効です');
    const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('このブラウザでは画像を処理できません');

    // PNGの透明部分を白で埋め、JPEG quality 0.8で再エンコードする。
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result?.type === 'image/jpeg') resolve(result);
          else reject(new Error('画像の圧縮に失敗しました'));
        },
        'image/jpeg',
        0.8,
      );
    });
    if (blob.size > MAX_RECEIPT_BYTES) throw new Error('圧縮後の画像が10MiBを超えています');
    return { blob, fileExtension: 'jpg' };
  } finally {
    URL.revokeObjectURL(url);
  }
}
