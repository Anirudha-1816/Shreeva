import express from 'express'
import { createCity, getCity } from '../../controllers/components/componentController.js'

const componentRouter = express.Router()


componentRouter.get('/City',getCity).post('/city',createCity)

export default componentRouter