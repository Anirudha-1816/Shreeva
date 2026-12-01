import express from 'express'
import { check } from '../controllers/user.contoller.js'

const userRouter = express.Router()

userRouter.post('/create',check)

export default userRouter