// Importing modules
import { body } from "express-validator";
import validateErrors from "../../../shared/utils/validateErrors.util.js";

const signupValidators = [

    // validating the name field
    body("name")
        .isString()
        .bail()
        .notEmpty()
        .withMessage("Name is required")
        .isLength({ min: 3 })
        .withMessage("Name must be at least 3 characters long"),

    // validating the email field
    body("email")
        .isString()
        .bail()
        .notEmpty()
        .withMessage("Email is required")
        .isEmail()
        .withMessage("Email is invalid"),

    // validating the password field
    body("password")
        .isString()
        .bail()
        .notEmpty()
        .withMessage("Password is required")
        .isLength({ min: 8, max: 72 })
        .withMessage("Password must be 8 to 72 characters long"),

    // validating errors
    validateErrors

];

const loginValidators = [

    // validating the email field
    body("email")
        .isString()
        .bail()
        .notEmpty()
        .withMessage("Email is required")
        .isEmail()
        .withMessage("Email is invalid"),

    // validating the password field
    body("password")
        .isString()
        .bail()
        .notEmpty()
        .withMessage("Password is required"),

    // validating errors
    validateErrors

];

export { signupValidators, loginValidators };
