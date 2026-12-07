const {app,BrowserWindow,Menu}=require('electron');
const path=require('path');
function create(){
 const w=new BrowserWindow({width:1200,height:850,title:'مستشفى النحاس التخصصي',autoHideMenuBar:true,webPreferences:{contextIsolation:true}});
 Menu.setApplicationMenu(null);
 w.loadFile(path.join(__dirname,'app','index.html'));
}
if(!app.requestSingleInstanceLock()){app.quit()}
else{
 app.on('second-instance',()=>{const w=BrowserWindow.getAllWindows()[0];if(w){if(w.isMinimized())w.restore();w.focus()}});
 app.whenReady().then(create);
 app.on('window-all-closed',()=>app.quit());
}
