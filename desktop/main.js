const {app,BrowserWindow,Menu}=require('electron');
const path=require('path');
function create(){
 const w=new BrowserWindow({width:1100,height:800,title:'الكافيه',autoHideMenuBar:true,webPreferences:{contextIsolation:true}});
 Menu.setApplicationMenu(null);
 w.loadFile(path.join(__dirname,'app','index.html'));
}
app.whenReady().then(create);
app.on('window-all-closed',()=>app.quit());
