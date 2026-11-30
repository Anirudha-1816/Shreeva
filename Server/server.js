import app from "./src/app.js";
import HTTP_STATUS from "./src/utils/statusCode.js";

app.use('/',(req,res)=>{
    res.status(HTTP_STATUS.OK).json({
        success : true,
        message : 'Working Properly'
    })
})

app.listen(process.env.PORT,()=>{
    console.log(`Running on PORT : ${process.env.PORT}`)

})

