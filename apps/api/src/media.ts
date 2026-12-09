import { Router } from 'express'
import { cloud } from './cloud.js'
import multer from 'multer'
import { z } from 'zod'
import { User, Media, Content, Revision } from './models.js'
import { identity, fail, ok, origins, limit, record, reserve } from './core.js'
export const media = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 3 },
}).single('file')
function formatOf(b: Buffer) {
  if (b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png'
  if (b.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'jpg'
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  if (b.toString('ascii', 0, 5) === '%PDF-') return 'pdf'
  return null
}
function configure() {
  if (!process.env.CLOUDINARY_API_SECRET) fail(503, 'Configure Cloudinary to upload.')
  cloud.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  })
}
async function save(file: Express.Multer.File | undefined, folder: string, alt: string) {
  if (!file) fail(400, 'Choose a file.')
  const format = formatOf(file.buffer)
  if (!format || (format === 'pdf' && folder !== 'portfolio/resume'))
    fail(400, 'Unsupported file format.')
  configure()
  await reserve(
    'uploads:' + new Date().toISOString().slice(0, 10),
    Number(process.env.UPLOAD_DAILY_LIMIT || 25),
    new Date(Date.now() + 172800000),
  )
  const result = await new Promise<import('cloudinary').UploadApiResponse>((resolve, reject) =>
    cloud.uploader
      .upload_stream(
        {
          folder: 'shefin-dev/' + folder,
          resource_type: 'image',
          allowed_formats: [format],
          overwrite: false,
          timeout: 15000,
        },
        (e, r) => (e || !r ? reject(e) : resolve(r)),
      )
      .end(file.buffer),
  )
  return Media.create({
    publicId: result.public_id,
    url: result.secure_url,
    bytes: result.bytes,
    folder,
    title: file.originalname.slice(0, 150),
    alt,
  })
}
media.post(
  '/account/avatar',
  limit(5),
  async (req, res, next) => {
    if (req.get('origin') !== origins.auth) fail(403, 'Use the identity application.')
    res.locals.owner = (await identity(req)).user
    next()
  },
  upload,
  async (req, res) => {
    const u = res.locals.owner,
      asset = await save(req.file, 'users/avatars/' + u.id, 'Profile photograph')
    await User.updateOne({ _id: u._id }, { avatar: asset.url })
    ok(res, asset.url)
  },
)
media.get('/admin/media', async (req, res) => {
  const v = z
    .object({ q: z.string().max(60).optional(), folder: z.string().max(100).optional() })
    .parse(req.query)
  ok(
    res,
    await Media.find({
      ...(v.folder ? { folder: v.folder } : {}),
      ...(v.q
        ? { title: { $regex: v.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }
        : {}),
    })
      .sort({ createdAt: -1 })
      .limit(100),
  )
})
media.post('/admin/media', limit(15), upload, async (req, res) => {
  const folder = z
    .enum([
      'portfolio/profile',
      'portfolio/projects',
      'portfolio/resume',
      'blog/covers',
      'blog/content',
      'branding',
      'shared',
    ])
    .parse(req.body.folder || 'shared')
  ok(
    res,
    await save(
      req.file,
      folder,
      z
        .string()
        .max(300)
        .parse(req.body.alt || ''),
    ),
  )
})
media.patch('/admin/media/:id', async (req, res) => {
  ok(
    res,
    await Media.findByIdAndUpdate(
      req.params.id,
      z
        .object({ title: z.string().max(150), alt: z.string().max(300) })
        .strict()
        .parse(req.body),
      { returnDocument: 'after' },
    ),
  )
  await record(res.locals.actor._id, 'media.rename', req.params.id)
})
media.delete('/admin/media/:id', async (req, res) => {
  if (req.body.confirm !== 'DELETE') fail(400, 'Confirmation required.')
  const asset = await Media.findById(req.params.id)
  if (!asset) fail(404, 'Asset not found.')
  const pattern = asset.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const references = [
    { cover: asset.url },
    { body: { $regex: pattern } },
    {
      $expr: {
        $in: [
          asset.url,
          {
            $map: {
              input: { $objectToArray: { $ifNull: ['$fields', {}] } },
              as: 'pair',
              in: '$$pair.v',
            },
          },
        ],
      },
    },
  ]
  if (
    (await Content.exists({ $or: references })) ||
    (await User.exists({ avatar: asset.url })) ||
    (await Revision.exists({
      $or: [
        { 'snapshot.cover': asset.url },
        { 'snapshot.body': { $regex: pattern } },
        {
          $expr: {
            $in: [
              asset.url,
              {
                $map: {
                  input: { $objectToArray: { $ifNull: ['$snapshot.fields', {}] } },
                  as: 'pair',
                  in: '$$pair.v',
                },
              },
            ],
          },
        },
      ],
    }))
  )
    fail(409, 'This asset is referenced by content or an account.')
  configure()
  await cloud.uploader.destroy(asset.publicId, { invalidate: true })
  await asset.deleteOne()
  await record(res.locals.actor._id, 'media.delete', asset.id)
  ok(res)
})
