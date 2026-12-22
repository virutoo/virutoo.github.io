import {readFileSync} from 'node:fs'
export const policy=JSON.parse(readFileSync(new URL('./automation.json',import.meta.url)))
const allowed=new Set(['release','statistics','links','feeds','advisories','discovery','draft','validation'])
export function automatic(category,config=policy){
 return config.version===1 && allowed.has(category) && config.automatic.includes(category)
}
export function publishable(config=policy){
 return config.production===true && ['release','statistics','validation','feeds'].every(key=>automatic(key,config))
}
