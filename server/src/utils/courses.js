export const COURSES = {
  'two-wheeler': {
    id: 'two-wheeler',
    label: 'Two-Wheeler',
    fee: 3500,
    schoolFee: 3500,
    govtFee: 0,
    lessonsTotal: 10,
    lessonDurationMinutes: 30,
    vehicleType: 'scooter',
    simulatorTotal: 0,
    roadSignsClass: true,
    theoryIncluded: false,
    homePickup: false,
    rtoSupport: false,
    summary: '10 riding lessons of 30 minutes on a scooter and a road signs class',
    includes: ['10 × 30 min scooter lessons', '1 road signs class'],
  },
  car: {
    id: 'car',
    label: 'Car Learner',
    fee: 7500,
    schoolFee: 7500,
    govtFee: 0,
    lessonsTotal: 20,
    lessonDurationMinutes: 45,
    vehicleType: 'car',
    simulatorTotal: 4,
    roadSignsClass: true,
    theoryIncluded: true,
    homePickup: true,
    rtoSupport: false,
    summary:
      '20 driving lessons of 45 minutes in a dual-control car, with pick-up from home, theory classes and 4 simulator sessions',
    includes: [
      '20 × 45 min dual-control car lessons',
      'Pick-up from home',
      'Theory classes',
      '4 simulator sessions',
    ],
  },
  'car-licence': {
    id: 'car-licence',
    label: 'Car + Licence',
    fee: 10500,
    schoolFee: 9500, // Taxable under 18% GST
    govtFee: 1000, // Pass-through Government RTO fee (0% GST, shown separately on bill)
    lessonsTotal: 20,
    lessonDurationMinutes: 45,
    vehicleType: 'car',
    simulatorTotal: 4,
    roadSignsClass: true,
    theoryIncluded: true,
    homePickup: true,
    rtoSupport: true,
    summary:
      'Everything in Car Learner, plus help with licence forms, an RTO test booking and the school car on test day',
    includes: [
      'Everything in Car Learner',
      'Licence forms assistance',
      'RTO test booking (govt. fee ₹1,000 shown apart)',
      'School car on test day',
    ],
  },
  refresher: {
    id: 'refresher',
    label: 'Refresher',
    fee: 700,
    schoolFee: 700,
    govtFee: 0,
    lessonsTotal: 1,
    lessonDurationMinutes: 60,
    vehicleType: 'car',
    simulatorTotal: 0,
    roadSignsClass: false,
    theoryIncluded: false,
    homePickup: false,
    rtoSupport: false,
    summary: 'One-hour lesson for licence holders who want their confidence back',
    includes: ['1 × 60 min (1-hour) refresher lesson', 'For existing licence holders'],
  },
};

export const COURSE_LIST = Object.values(COURSES);

export function getCourseSpec(courseId) {
  return COURSES[courseId] || COURSES.car;
}
