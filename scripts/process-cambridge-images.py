"""Turn the owner-supplied master PNGs into the published WebP files.

Usage:  python -I scripts/process-cambridge-images.py <masters_dir> <out_dir>

Per master "master_cambridge-b2-t01-a.png" it writes, in <out_dir>:
  cambridge-b2-t01-a.webp        1200 x 800  (inline), target <= 120 KB
  cambridge-b2-t01-a-large.webp  native size (enlarge / presentation), target <= 260 KB
Masters are never upscaled. Metadata is not copied (the visible AI-illustration
acknowledgement on every page is the disclosure; masters keep their own credentials).
"""
import glob, os, sys
from PIL import Image

INLINE = (1200, 800)
MAX_INLINE, MAX_LARGE = 120 * 1024, 260 * 1024


def save_under(img, path, limit):
    for q in (86, 82, 78, 74, 70, 66, 62):
        img.save(path, 'WEBP', quality=q, method=6)
        if os.path.getsize(path) <= limit:
            return q
    return q


def main(masters, out, prefix='cambridge'):
    os.makedirs(out, exist_ok=True)
    for src in sorted(glob.glob(os.path.join(masters, f'master_{prefix}-*.png'))):
        name = os.path.basename(src)[len('master_'):-len('.png')]
        im = Image.open(src).convert('RGB')
        w, h = im.size
        if abs(w / h - 1.5) > 0.002:
            print('WARNING not 3:2:', src, w, h)
        large = os.path.join(out, name + '-large.webp')
        ql = save_under(im, large, MAX_LARGE)
        inline_im = im.resize(INLINE, Image.LANCZOS) if w > INLINE[0] else im
        inl = os.path.join(out, name + '.webp')
        qi = save_under(inline_im, inl, MAX_INLINE)
        print(f"{name}: large {w}x{h} q{ql} {os.path.getsize(large)//1024} KB | inline {inline_im.size[0]}x{inline_im.size[1]} q{qi} {os.path.getsize(inl)//1024} KB")


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], *(sys.argv[3:4]))
