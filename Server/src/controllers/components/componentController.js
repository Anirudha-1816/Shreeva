import { City } from '../../models/components/city.model.js';
import HTTP_STATUS from '../../utils/statusCode.js';


export const createComponents = (Model) => async (req, res, next) => {
  try {
    const data = req.body;

    if (!data || (Array.isArray(data) && data.length === 0)) {
      const error = new Error("Invalid request: creation failed");
      error.status = HTTP_STATUS.BAD_REQUEST;
      error.extraDetails = "Data is missing";
      return next(error);
    }

    const document = await Model.create(data);

    return res.status(HTTP_STATUS.CREATED).json({
      success: true,
      message: "Document(s) created successfully",
    });
  } catch (err) {
    return next(err);
  }
};


//Reusable controller for getting components

export const getComponents = (Model)=> async (req,res,next)=>{

    try {
    const document = await Model.find().sort({order: 1 , createdAt: -1 })

    if(!document){
        const error = new Error('No document found');
        error.status = HTTP_STATUS.NOT_FOUND
        error.extraDetails = 'No such as document is listed on dataBase'

        return next(error)
    }

    res.status(HTTP_STATUS.OK).json({
        success : true,
        data : document
    })

    } catch (err){
        next(err)

    }

}

export const createCity = createComponents(City)
export const getCity = getComponents(City)