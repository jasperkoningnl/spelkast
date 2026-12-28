import { chromium } from "/home/claude/pw/node_modules/playwright/index.mjs";
const b=await chromium.launch();for(const k of["nl","europa","wereld"]){const p=await b.newPage({viewport:{width:1400,height:900}});await p.goto("file:///home/claude/geo/"+k+".html");await p.locator("svg").screenshot({path:k+".png"})}await b.close();
