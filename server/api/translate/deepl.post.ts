import { defineEventHandler, readBody, setResponseStatus } from 'h3'
import { handleDeeplRequest } from '../../utils/deepl'

export default defineEventHandler(async (event) => {
  const { status, body } = await handleDeeplRequest(await readBody<unknown>(event))
  setResponseStatus(event, status)
  return body
})
