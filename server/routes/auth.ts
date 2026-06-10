import { Router, type Request, type Response } from 'express'
import { authFromRequest, loginUser, registerUser } from '../services/authStore.js'

const router = Router()

router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    res.json(await registerUser(req.body?.username ?? '', req.body?.password ?? '', req.body?.confirmPassword ?? ''))
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : '注册失败' })
  }
})

router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    res.json(await loginUser(req.body?.username ?? '', req.body?.password ?? ''))
  } catch (error) {
    res.status(401).json({ error: error instanceof Error ? error.message : '登录失败' })
  }
})

router.post('/logout', async (req: Request, res: Response): Promise<void> => {
  res.json({ success: true })
})

router.get('/me', async (req: Request, res: Response): Promise<void> => {
  const user = authFromRequest(req)
  if (!user) {
    res.status(401).json({ error: '未登录' })
    return
  }
  res.json({ user })
})

export default router
