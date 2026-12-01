import User from "../models/user.model.js"
import HTTP_STATUS from "../utils/statusCode.js"

export const check = async (req,res) => {


    try{

        const {email , userName} = req.body
        
        console.log(userName)
        console.log(email)
        
        await User.create({
            userName : userName,
            email : email
        })
        
        res.status(HTTP_STATUS.CREATED).json({
            success : true,
            message : 'Check Complete',
            data : User
        })
    }
    catch(err){
        console.log(err)
    }
    
    

    
}