import express from 'express'
import dotenv from 'dotenv'
import connectToDataBase from './configs/dataBaseConnection.js'
import userRouter from './routes/user.route.js'
import cookieParser from 'cookie-parser'
import componentRouter from './routes/components/component.routes.js'

dotenv.config()

const app = express()

connectToDataBase()
app.use(express.json())
app.use(cookieParser())



app.use('/users',userRouter)
app.use('/components',componentRouter)
export default app
