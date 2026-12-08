export interface TimezoneOption {
  value: string;
  label: string;
}

export const TIMEZONE_OPTIONS: TimezoneOption[] = [
  { value: "UTC -12:00", label: "(UTC -12:00) Baker/Howland Island" },
  { value: "UTC -11:00", label: "(UTC -11:00) Niue" },
  { value: "UTC -10:00", label: "(UTC -10:00) Hawaii-Aleutian Standard Time, Cook Islands, Tahiti" },
  { value: "UTC -9:30", label: "(UTC -9:30) Marquesas Islands" },
  { value: "UTC -9:00", label: "(UTC -9:00) Alaska Standard Time, Gambier Islands" },
  { value: "UTC -8:00", label: "(UTC -8:00) Pacific Standard Time, Clipperton Island" },
  { value: "UTC -7:00", label: "(UTC -7:00) Mountain Standard Time" },
  { value: "UTC -6:00", label: "(UTC -6:00) Central Standard Time" },
  { value: "UTC -5:00", label: "(UTC -5:00) Eastern Standard Time, Western Caribbean Standard Time" },
  { value: "UTC -4:30", label: "(UTC -4:30) Venezuelan Standard Time" },
  { value: "UTC -4:00", label: "(UTC -4:00) Atlantic Standard Time, Eastern Caribbean Standard Time" },
  { value: "UTC -3:30", label: "(UTC -3:30) Newfoundland Standard Time" },
  { value: "UTC -3:00", label: "(UTC -3:00) Argentina, Brazil, French Guiana, Uruguay" },
  { value: "UTC -2:00", label: "(UTC -2:00) South Georgia/South Sandwich Islands" },
  { value: "UTC -1:00", label: "(UTC -1:00) Azores, Cape Verde Islands" },
  { value: "UTC", label: "(UTC) Greenwich Mean Time, Western European Time" },
  { value: "UTC +1:00", label: "(UTC +1:00) Central European Time, West Africa Time" },
  { value: "UTC +2:00", label: "(UTC +2:00) Central Africa Time, Eastern European Time, Kaliningrad Time" },
  { value: "UTC +3:00", label: "(UTC +3:00) Moscow Time, East Africa Time, Arabia Standard Time" },
  { value: "UTC +3:30", label: "(UTC +3:30) Iran Standard Time" },
  { value: "UTC +4:00", label: "(UTC +4:00) Azerbaijan Standard Time, Samara Time" },
  { value: "UTC +4:30", label: "(UTC +4:30) Afghanistan" },
  { value: "UTC +5:00", label: "(UTC +5:00) Pakistan Standard Time, Yekaterinburg Time" },
  { value: "UTC +5:30", label: "(UTC +5:30) Indian Standard Time, Sri Lanka Time" },
  { value: "UTC +5:45", label: "(UTC +5:45) Nepal Time" },
  { value: "UTC +6:00", label: "(UTC +6:00) Bangladesh Standard Time, Bhutan Time, Omsk Time" },
  { value: "UTC +6:30", label: "(UTC +6:30) Cocos Islands, Myanmar" },
  { value: "UTC +7:00", label: "(UTC +7:00) Krasnoyarsk Time, Cambodia, Laos, Thailand, Vietnam" },
  { value: "UTC +8:00", label: "(UTC +8:00) Australian Western Standard Time, Beijing Time, Irkutsk Time" },
  { value: "UTC +8:45", label: "(UTC +8:45) Australian Central Western Standard Time" },
  { value: "UTC +9:00", label: "(UTC +9:00) Japan Standard Time, Korea Standard Time, Yakutsk Time" },
  { value: "UTC +9:30", label: "(UTC +9:30) Australian Central Standard Time" },
  { value: "UTC +10:00", label: "(UTC +10:00) Australian Eastern Standard Time, Vladivostok Time" },
  { value: "UTC +10:30", label: "(UTC +10:30) Lord Howe Island" },
  { value: "UTC +11:00", label: "(UTC +11:00) Srednekolymsk Time, Solomon Islands, Vanuatu" },
  { value: "UTC +11:30", label: "(UTC +11:30) Norfolk Island" },
  { value: "UTC +12:00", label: "(UTC +12:00) Fiji, Gilbert Islands, Kamchatka Time, New Zealand Standard Time" },
  { value: "UTC +12:45", label: "(UTC +12:45) Chatham Islands Standard Time" },
  { value: "UTC +13:00", label: "(UTC +13:00) Samoa Time Zone, Phoenix Islands Time, Tonga" },
  { value: "UTC +14:00", label: "(UTC +14:00) Line Islands" },
];

export const VALID_TIMEZONE_VALUES = new Set(TIMEZONE_OPTIONS.map((t) => t.value));
