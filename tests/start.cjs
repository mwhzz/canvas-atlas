// What every test needs: Playwright, the folder of the project, sample media, and a place outside the project for what a test writes.
const path=require("path"),fs=require("fs"),os=require("os");
exports.root=path.resolve(__dirname,"..").replace(/\\/g,"/");exports.media=__dirname.replace(/\\/g,"/")+"/media/";
exports.out=(process.env.DOSSIER_OUT||path.join(os.tmpdir(),"dossier-tests")).replace(/\\/g,"/");fs.mkdirSync(exports.out,{recursive:true});
try{exports.playwright=require(process.env.PLAYWRIGHT||"playwright")}catch(e){console.log("Playwright is needed. Run: npm install playwright, or set PLAYWRIGHT to the folder of one you have.");process.exit(1)}
