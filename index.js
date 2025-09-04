// server/index.js
import packsRouter from "./routes/packs.js";
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import Stripe from 'stripe'
import { z } from 'zod'

const app = express()
app.use(cors())
app.use(express.json())
app.use("/api/packs", packsRouter);

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)

// BD mock (en producción usa Postgres/MySQL)
import packs from './packs.json' assert { type: 'json' }

// LISTAR PACKS (opcionalmente por categoría)
app.get('/api/packs', (req, res) => {
  const { categoria, q } = req.query
  let list = packs
  if (categoria && categoria !== 'Todos') list = list.filter(p => p.categoria === categoria)
  if (q) {
    const s = String(q).toLowerCase()
    list = list.filter(p =>
      `${p.destino} ${p.titulo} ${p.descripcion}`.toLowerCase().includes(s)
    )
  }
  res.json(list)
})

// DETALLE
app.get('/api/packs/:id', (req, res) => {
  const pack = packs.find(p => p.id === req.params.id)
  if (!pack) return res.status(404).json({ error: 'Pack no encontrado' })
  res.json(pack)
})

// CHECKOUT (Stripe Payment Intent)
const CheckoutSchema = z.object({
  packId: z.string(),
  email: z.string().email(),
})
app.post('/api/checkout', async (req, res) => {
  const parse = CheckoutSchema.safeParse(req.body)
  if (!parse.success) return res.status(400).json({ error: 'Payload inválido' })
  const { packId, email } = parse.data
  const pack = packs.find(p => p.id === packId)
  if (!pack) return res.status(404).json({ error: 'Pack no encontrado' })

  const intent = await stripe.paymentIntents.create({
    amount: Math.round(pack.precio * 100),
    currency: 'eur',
    receipt_email: email,
    metadata: { packId },
    automatic_payment_methods: { enabled: true },
  })

  res.json({ clientSecret: intent.client_secret })
})

// CONFIRMACIÓN DE RESERVA (simulada)
app.post('/api/confirm', (req, res) => {
  const code = `ESC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
  // aquí guardarías la reserva en BD (usuario, pack, intentId, fechas, etc.)
  res.json({ confirmation: code })
})

const port = process.env.PORT || 4000
app.listen(port, () => console.log(`API on http://localhost:${port}`))
