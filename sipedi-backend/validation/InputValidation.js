import * as Yup from "yup";

export const LoginSchema = Yup.object().shape({
    email: Yup.string()
        .email("Format email tidak valid.")
        .trim()
        .required("Email wajib diisi.")
        .lowercase("Email harus menggunakan huruf kecil.")
        .test(
            "no-sql-syntax",
            "Email mengandung karakter tidak valid.",
            (value) => !/['"%;\\]/.test(value)
        ),
    password: Yup.string()
        .trim()
        .required("Kata sandi wajib diisi.")
        .min(8, "Kata sandi minimal 8 karakter.")
        .test(
            "no-sql-syntax",
            "Kata sandi mengandung karakter tidak valid.",
            (value) => !/['"%;\\]/.test(value)
        ),
});

export const ForgotPasswordSchema = Yup.object().shape({
    email: Yup.string()
        .email("Format email tidak valid.")
        .trim()
        .required("Email wajib diisi.")
        .lowercase("Email harus menggunakan huruf kecil.")
        .test(
            "no-sql-syntax",
            "Email mengandung karakter tidak valid.",
            (value) => !/['"%;\\]/.test(value)
        ),
});

export const RegisterSchema = Yup.object().shape({
    username: Yup.string()
        .required("Nama pengguna wajib diisi.")
        .trim()
        .test(
            "no-sql-syntax",
            "Nama pengguna mengandung karakter tidak valid.",
            (value) => !/['"%;\\]/.test(value)
        ),
    email: Yup.string()
        .required("Email wajib diisi.")
        .trim()
        .email("Format email tidak valid.")
        .lowercase("Email harus menggunakan huruf kecil.")
        .test(
            "no-sql-syntax",
            "Email mengandung karakter tidak valid.",
            (value) => !/['"%;\\]/.test(value)
        ),
    password: Yup.string()
        .required("Kata sandi wajib diisi.")
        .trim()
        .min(8, "Kata sandi minimal 8 karakter.")
        .test(
            "no-sql-syntax",
            "Kata sandi mengandung karakter tidak valid.",
            (value) => !/['"%;\\]/.test(value)
        ),
    phoneNumber: Yup.string()
        .trim()
        .matches(/^[0-9]{10,15}$/, "Nomor telepon harus 10 sampai 15 digit angka.")
        .test(
            "no-sql-syntax",
            "Nomor telepon mengandung karakter tidak valid.",
            (value) => !/['"%;\\]/.test(value)
        ),
});
