// Turns a phone number as people write it into the form WhatsApp needs, such as 923001234567.
export const toWhatsappNumber = (phone: string, countryCode: string): string | null => {
  const isInternational = /^\s*(\+|00)/.test(phone);
  const digits = phone.replace(/\D/g, "");
  const hasCode = isInternational || (!digits.startsWith("0") && digits.startsWith(countryCode) && digits.length > 10);
  const number = isInternational ? digits.replace(/^00/, "") : hasCode ? digits : `${countryCode}${digits.replace(/^0/, "")}`;
  return /^[1-9]\d{7,14}$/.test(number) ? number : null;
};

// Opens a chat with the message already typed. The person still presses send.
export const whatsappUrl = (number: string, text: string): string => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
