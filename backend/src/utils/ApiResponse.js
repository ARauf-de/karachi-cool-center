class ApiResponse{
    constructor(
        //consttuctor apiresponse class ko intialize kr rha hai
        statuscode,
        data,
        message = "Success"

    )
    {
//yaha super call nhi hoga q k super call jb hota hai jb apko parent class k constructor ko call krna hota hai or idhar koi parent class nhi hai
this.message=message;
this.data=data;
this.statuscode=statuscode;
this.success=statuscode<400;
    }
}
//ye code il tarah k templete hai ya ye keh lo hum custom error define kr rhy hai takky hamie bar bar har jaga code likhna na pare 
export default ApiResponse