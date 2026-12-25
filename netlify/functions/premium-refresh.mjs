// Premium access: refresh. Logic lives in _premium/core.js. Never caches; sends no card or personal data to the browser.
import { getStore } from '@netlify/blobs';
import Stripe from 'stripe';
import { toEvent, toResponse } from './_premium/adapter.js';
import runtime from './_premium/runtime.js';
export default async (req) => toResponse(await runtime({ getStore, Stripe }).refresh(await toEvent(req)));
