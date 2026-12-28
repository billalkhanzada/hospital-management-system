import * as Yup from "yup";
import { optionalText, requiredText } from "../../validators/fields.js";

const phoneNumber = (label: string) => Yup.string().trim().transform((value: string) => value || null).matches(/^\+[1-9]\d{7,14}$/, `${label} must look like +923001234567`).nullable();

export const connectionSchemas = {
  TWILIO: Yup.object({
    accountSid: Yup.string().trim().matches(/^AC[0-9a-f]{32}$/i, "The account SID starts with AC").required("Account SID is required"),
    authToken: requiredText("Auth token", 100),
    smsFrom: phoneNumber("SMS number"),
    whatsappFrom: phoneNumber("WhatsApp number"),
    whatsappTemplateSid: optionalText("WhatsApp template", 60),
    countryCode: Yup.string().trim().matches(/^\+\d{1,3}$/, "Use a code such as +92").required("Country code is required"),
  }).test("sender", "Add an SMS number or a WhatsApp number", (value) => Boolean(value.smsFrom || value.whatsappFrom)),
  STRIPE: Yup.object({
    secretKey: Yup.string().trim().matches(/^(sk|rk)_(test|live)_\w+$/, "The secret key starts with sk_ or rk_").required("Secret key is required"),
    webhookSecret: Yup.string().trim().matches(/^whsec_\S+$/, "The signing secret starts with whsec_").required("Signing secret is required"),
  }),
};

export type TwilioConfig = Yup.InferType<typeof connectionSchemas.TWILIO>;
export type StripeConfig = Yup.InferType<typeof connectionSchemas.STRIPE>;
export type Configs = { TWILIO: TwilioConfig; STRIPE: StripeConfig };
