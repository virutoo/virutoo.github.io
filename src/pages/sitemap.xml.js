import {posts,site} from '../notes.js'
import {projects} from '../projects.js'
export function GET(){
 const paths=['/','/about/','/writing/','/recruiters/','/resume/',...projects.map(p=>'/projects/'+p.slug+'/'),...posts.map(p=>p.url.replace(/\/?$/,'/'))]
 return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(path=>'<url><loc>'+site+path+'</loc></url>').join('')+'</urlset>',{headers:{'Content-Type':'application/xml'}})
}
