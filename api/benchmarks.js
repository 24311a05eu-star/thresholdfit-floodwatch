import {vercelHandler} from '../src/vercel-handler.js';
import data from '../benchmarks/results.json' with {type:'json'};
export default {fetch:vercelHandler('/api/benchmarks',data)};
