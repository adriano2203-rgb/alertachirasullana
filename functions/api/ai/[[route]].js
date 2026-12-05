import {handleAI} from '../../../server/chira-ai/handler.mjs';

export const onRequest=context=>handleAI({request:context.request,env:context.env,waitUntil:task=>context.waitUntil(task)});
