import { ForgotPasswordSchema, LoginSchema, RegisterSchema } from "../validation/InputValidation.js";

const buildHandler = (schema) => async (req, res, next) => {
    try {
        await schema.validate(req.body, { abortEarly: false });
        return next();
    } catch (error) {
        const validationErrors = {};
        for (const err of error.inner || []) {
            if (!validationErrors[err.path]) {
                validationErrors[err.path] = err.message;
            }
        }
        const firstMsg = Object.values(validationErrors)[0] || "Validasi gagal.";
        return res.status(400).json({
            status: 400,
            message: firstMsg,
            msg: "Validasi gagal.",
            errors: validationErrors,
        });
    }
};

export const ValidateLogin = buildHandler(LoginSchema);
export const ValidateForgotPassword = buildHandler(ForgotPasswordSchema);
export const ValidateRegister = buildHandler(RegisterSchema);
