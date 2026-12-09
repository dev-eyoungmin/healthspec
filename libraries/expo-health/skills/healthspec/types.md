# HealthSpec type ids

<!-- GENERATED from spec/schema by `pnpm codegen` — edit the JSON, not this file. -->

184 types. Use these ids — never HealthKit identifiers or Health Connect record names — in `read`, `write`, `aggregate`, permissions and the config plugin.

Columns: **iOS** / **Android** — `rw` read and write, `r` read only, `—` not on that platform (rejects with `NOT_SUPPORTED`). **Value** — fields of `record.value`, with their canonical unit; `?` marks optional fields. **Aggregate** — the `fn` values `aggregate` accepts.

## activity

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `active_energy` | interval | rw | rw | sum | `kilocalories` (kcal) |
| `activity_summary` | interval | r | — | count | `date`, `activeEnergyKilocalories?` (kcal), `activeEnergyGoalKilocalories?` (kcal), `exerciseMinutes?` (min), `exerciseGoalMinutes?` (min), `standHours?` (count), `standGoalHours?` (count), `moveMinutes?` (min), `moveGoalMinutes?` (min), `activityMoveMode?` |
| `apple_exercise_time` | interval | r | — | sum | `minutes` (min) |
| `apple_move_time` | interval | r | — | sum | `minutes` (min) |
| `apple_stand_hour` | interval | r | — | count, duration | `status` |
| `apple_stand_time` | interval | r | — | sum | `minutes` (min) |
| `basal_energy` | interval | rw | — | sum | `kilocalories` (kcal) |
| `cross_country_skiing_speed` | sample | rw | — | avg, min, max | `metersPerSecond` (m/s) |
| `cycling_cadence` | sample | rw | rw | avg, min, max | `rpm` (rpm) |
| `cycling_functional_threshold_power` | sample | rw | — | avg, min, max | `watts` (W) |
| `cycling_power` | sample | rw | — | avg, min, max | `watts` (W) |
| `cycling_speed` | sample | rw | — | avg, min, max | `metersPerSecond` (m/s) |
| `distance` | interval | rw | rw | sum | `meters` (m) |
| `distance_cross_country_skiing` | interval | rw | — | sum | `meters` (m) |
| `distance_cycling` | interval | rw | — | sum | `meters` (m) |
| `distance_downhill_snow_sports` | interval | rw | — | sum | `meters` (m) |
| `distance_paddle_sports` | interval | rw | — | sum | `meters` (m) |
| `distance_rowing` | interval | rw | — | sum | `meters` (m) |
| `distance_skating_sports` | interval | rw | — | sum | `meters` (m) |
| `distance_swimming` | interval | rw | — | sum | `meters` (m) |
| `distance_wheelchair` | interval | rw | — | sum | `meters` (m) |
| `elevation_gained` | interval | — | rw | sum | `meters` (m) |
| `estimated_workout_effort_score` | sample | rw | — | avg, min, max | `score` (score) |
| `exercise_route` | interval | rw | w | count | `sessionId?`, `points` |
| `exercise_session` | session | rw | rw | count, duration | `activity`, `title?` Android only, `notes?` Android only, `plannedSessionId?` Android only |
| `floors_climbed` | interval | rw | rw | sum | `count` (count) |
| `nike_fuel` | interval | rw | — | sum | `count` (count) |
| `paddle_sports_speed` | sample | rw | — | avg, min, max | `metersPerSecond` (m/s) |
| `physical_effort` | sample | rw | — | avg, min, max | `metsEquivalent` (kcal/(kg·h)) |
| `planned_exercise_session` | session | — | rw | count | `activity`, `title?`, `notes?`, `hasExplicitTime?`, `completedSessionId?`, `blocks` |
| `power` | sample | — | rw | avg, min, max | `watts` (W) |
| `rowing_speed` | sample | rw | — | avg, min, max | `metersPerSecond` (m/s) |
| `running_ground_contact_time` | sample | rw | — | avg, min, max | `milliseconds` (ms) |
| `running_power` | sample | rw | — | avg, min, max | `watts` (W) |
| `running_speed` | sample | rw | — | avg, min, max | `metersPerSecond` (m/s) |
| `running_stride_length` | sample | rw | — | avg, min, max | `meters` (m) |
| `running_vertical_oscillation` | sample | rw | — | avg, min, max | `centimeters` (cm) |
| `speed` | sample | — | rw | avg, min, max | `metersPerSecond` (m/s) |
| `steps` | interval | rw | rw | sum | `count` (count) |
| `steps_cadence` | sample | — | rw | avg, min, max | `stepsPerMinute` (steps/min) |
| `swimming_stroke_count` | interval | rw | — | sum | `count` (count) |
| `total_energy` | interval | r | rw | sum | `kilocalories` (kcal) |
| `underwater_depth` | sample | rw | — | avg, min, max | `meters` (m) |
| `vo2_max` | sample | rw | rw | avg, min, max | `mlPerKgPerMin` (mL/kg/min), `measurementMethod?` Android only |
| `wheelchair_pushes` | interval | rw | rw | sum | `count` (count) |
| `workout_effort_score` | sample | rw | — | avg, min, max | `score` (score) |

## body

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `basal_metabolic_rate` | sample | — | rw | avg, min, max | `kilocaloriesPerDay` (kcal/day) |
| `body_fat` | sample | rw | rw | avg, min, max | `percent` (%) |
| `body_mass_index` | sample | rw | — | avg, min, max | `value` (kg/m²) |
| `body_water_mass` | sample | — | rw | avg, min, max | `kilograms` (kg) |
| `bone_mass` | sample | — | rw | avg, min, max | `kilograms` (kg) |
| `height` | sample | rw | rw | avg, min, max | `meters` (m) |
| `lean_body_mass` | sample | rw | rw | avg, min, max | `kilograms` (kg) |
| `waist_circumference` | sample | rw | — | avg, min, max | `meters` (m) |
| `weight` | sample | rw | rw | avg, min, max | `kilograms` (kg) |

## clinical

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `clinical_allergy` | interval | r | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_condition` | interval | r | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_coverage` | interval | r | — | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_immunization` | interval | r | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_lab_result` | interval | r | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_medication` | interval | r | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_note` | interval | r | — | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_personal_details` | interval | — | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_practitioner_details` | interval | — | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_pregnancy` | interval | — | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_procedure` | interval | r | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_social_history` | interval | — | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_visit` | interval | — | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `clinical_vital_sign` | interval | r | r | count | `resourceType`, `fhirVersion?`, `displayName?`, `sourceUrl?`, `fhir` |
| `medication_dose` | sample | r | — | count | `medicationId`, `medicationName?`, `status`, `scheduleType`, `scheduledAt?`, `scheduledDose?` (dose), `dose?` (dose), `unit?` |

## cycle

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `basal_body_temperature` | sample | rw | rw | avg, min, max | `celsius` (°C), `measurementLocation?` |
| `bleeding_after_pregnancy` | interval | rw | — | count, duration | `flow` |
| `bleeding_during_pregnancy` | interval | rw | — | count, duration | `flow` |
| `cervical_mucus` | sample | rw | rw | count | `appearance?`, `sensation?` Android only |
| `contraceptive` | interval | rw | — | count, duration | `method` |
| `infrequent_menstrual_cycles` | interval | r | — | count, duration | — |
| `intermenstrual_bleeding` | sample | rw | rw | count | — |
| `irregular_menstrual_cycles` | interval | r | — | count, duration | — |
| `lactation` | interval | rw | — | count, duration | — |
| `menstruation_flow` | interval | rw | rw | count | `flow`, `cycleStart?` iOS only |
| `menstruation_period` | interval | — | rw | count, duration | — |
| `ovulation_test` | sample | rw | rw | count | `result` |
| `persistent_intermenstrual_bleeding` | interval | r | — | count, duration | — |
| `pregnancy` | interval | rw | — | count, duration | — |
| `pregnancy_test` | sample | rw | — | count | `result` |
| `progesterone_test` | sample | rw | — | count | `result` |
| `prolonged_menstrual_periods` | interval | r | — | count, duration | — |
| `sexual_activity` | sample | rw | rw | count | `protectionUsed?` |

## environment

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `audiogram` | interval | r | — | count | `points` |
| `environmental_audio_exposure` | sample | rw | — | avg, min, max | `decibels` (dB(A)) |
| `environmental_audio_exposure_event` | interval | r | — | count, duration | — |
| `environmental_sound_reduction` | sample | rw | — | avg, min, max | `decibels` (dB(A)) |
| `headphone_audio_exposure` | sample | rw | — | avg, min, max | `decibels` (dB(A)) |
| `headphone_audio_exposure_event` | interval | r | — | count, duration | — |
| `time_in_daylight` | interval | rw | — | sum | `minutes` (min) |
| `uv_exposure` | sample | rw | — | avg, min, max | `uvIndex` (UV index) |
| `water_temperature` | sample | rw | — | avg, min, max | `celsius` (°C) |

## mind

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `state_of_mind` | sample | rw | — | count, avg, min, max | `kind`, `valence` (valence), `valenceClassification?`, `labels?`, `associations?` |

## mobility

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `apple_walking_steadiness` | sample | r | — | avg, min, max | `percent` (%) |
| `apple_walking_steadiness_event` | interval | r | — | count, duration | `level` |
| `number_of_times_fallen` | interval | rw | — | sum | `count` (count) |
| `six_minute_walk_distance` | sample | rw | — | avg, min, max | `meters` (m) |
| `stair_ascent_speed` | sample | rw | — | avg, min, max | `metersPerSecond` (m/s) |
| `stair_descent_speed` | sample | rw | — | avg, min, max | `metersPerSecond` (m/s) |
| `walking_asymmetry` | sample | r | — | avg, min, max | `percent` (%) |
| `walking_double_support` | sample | rw | — | avg, min, max | `percent` (%) |
| `walking_speed` | sample | rw | — | avg, min, max | `metersPerSecond` (m/s) |
| `walking_step_length` | sample | rw | — | avg, min, max | `meters` (m) |

## nutrition

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `hydration` | interval | rw | rw | sum | `liters` (L) |
| `number_of_alcoholic_beverages` | interval | rw | — | sum | `count` (count) |
| `nutrition` | interval | rw | rw | sum | `kilocalories?` (kcal), `energyFromFatKilocalories?` (kcal), `proteinGrams?` (g), `carbohydrateGrams?` (g), `fatGrams?` (g), `fatSaturatedGrams?` (g), `fatMonounsaturatedGrams?` (g), `fatPolyunsaturatedGrams?` (g), `transFatGrams?` (g), `unsaturatedFatGrams?` (g), `fiberGrams?` (g), `sugarGrams?` (g), `cholesterolMilligrams?` (mg), `sodiumMilligrams?` (mg), `potassiumMilligrams?` (mg), `calciumMilligrams?` (mg), `ironMilligrams?` (mg), `magnesiumMilligrams?` (mg), `phosphorusMilligrams?` (mg), `zincMilligrams?` (mg), `copperMilligrams?` (mg), `manganeseMilligrams?` (mg), `chlorideMilligrams?` (mg), `seleniumMicrograms?` (mcg), `iodineMicrograms?` (mcg), `chromiumMicrograms?` (mcg), `molybdenumMicrograms?` (mcg), `vitaminAMicrograms?` (mcg), `vitaminB6Milligrams?` (mg), `vitaminB12Micrograms?` (mcg), `vitaminCMilligrams?` (mg), `vitaminDMicrograms?` (mcg), `vitaminEMilligrams?` (mg), `vitaminKMicrograms?` (mcg), `thiaminMilligrams?` (mg), `riboflavinMilligrams?` (mg), `niacinMilligrams?` (mg), `folateMicrograms?` (mcg), `folicAcidMicrograms?` (mcg), `biotinMicrograms?` (mcg), `pantothenicAcidMilligrams?` (mg), `caffeineMilligrams?` (mg), `mealType?`, `name?` |

## respiratory

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `forced_expiratory_volume_1` | sample | rw | — | avg, min, max | `liters` (L) |
| `forced_vital_capacity` | sample | rw | — | avg, min, max | `liters` (L) |
| `inhaler_usage` | interval | rw | — | sum | `count` (count) |
| `peak_expiratory_flow_rate` | sample | rw | — | avg, min, max | `litersPerMinute` (L/min) |

## sleep

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `sleep_apnea_event` | interval | r | — | count, duration | — |
| `sleep_session` | session | rw | rw | duration, count | `stages`, `title?` Android only, `notes?` Android only |

## symptom

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `symptom_abdominal_cramps` | interval | rw | — | count, duration | `severity` |
| `symptom_acne` | interval | rw | — | count, duration | `severity` |
| `symptom_appetite_changes` | interval | rw | — | count, duration | `change` |
| `symptom_bladder_incontinence` | interval | rw | — | count, duration | `severity` |
| `symptom_bloating` | interval | rw | — | count, duration | `severity` |
| `symptom_breast_pain` | interval | rw | — | count, duration | `severity` |
| `symptom_chest_tightness_or_pain` | interval | rw | — | count, duration | `severity` |
| `symptom_chills` | interval | rw | — | count, duration | `severity` |
| `symptom_constipation` | interval | rw | — | count, duration | `severity` |
| `symptom_coughing` | interval | rw | — | count, duration | `severity` |
| `symptom_diarrhea` | interval | rw | — | count, duration | `severity` |
| `symptom_dizziness` | interval | rw | — | count, duration | `severity` |
| `symptom_dry_skin` | interval | rw | — | count, duration | `severity` |
| `symptom_fainting` | interval | rw | — | count, duration | `severity` |
| `symptom_fatigue` | interval | rw | — | count, duration | `severity` |
| `symptom_fever` | interval | rw | — | count, duration | `severity` |
| `symptom_generalized_body_ache` | interval | rw | — | count, duration | `severity` |
| `symptom_hair_loss` | interval | rw | — | count, duration | `severity` |
| `symptom_headache` | interval | rw | — | count, duration | `severity` |
| `symptom_heartburn` | interval | rw | — | count, duration | `severity` |
| `symptom_hot_flashes` | interval | rw | — | count, duration | `severity` |
| `symptom_loss_of_smell` | interval | rw | — | count, duration | `severity` |
| `symptom_loss_of_taste` | interval | rw | — | count, duration | `severity` |
| `symptom_lower_back_pain` | interval | rw | — | count, duration | `severity` |
| `symptom_memory_lapse` | interval | rw | — | count, duration | `severity` |
| `symptom_mood_changes` | interval | rw | — | count, duration | `presence` |
| `symptom_nausea` | interval | rw | — | count, duration | `severity` |
| `symptom_night_sweats` | interval | rw | — | count, duration | `severity` |
| `symptom_pelvic_pain` | interval | rw | — | count, duration | `severity` |
| `symptom_rapid_pounding_or_fluttering_heartbeat` | interval | rw | — | count, duration | `severity` |
| `symptom_runny_nose` | interval | rw | — | count, duration | `severity` |
| `symptom_shortness_of_breath` | interval | rw | — | count, duration | `severity` |
| `symptom_sinus_congestion` | interval | rw | — | count, duration | `severity` |
| `symptom_skipped_heartbeat` | interval | rw | — | count, duration | `severity` |
| `symptom_sleep_changes` | interval | rw | — | count, duration | `presence` |
| `symptom_sore_throat` | interval | rw | — | count, duration | `severity` |
| `symptom_vaginal_dryness` | interval | rw | — | count, duration | `severity` |
| `symptom_vomiting` | interval | rw | — | count, duration | `severity` |
| `symptom_wheezing` | interval | rw | — | count, duration | `severity` |

## vitals

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `apple_sleeping_breathing_disturbances` | sample | r | — | avg, min, max | `count` (count) |
| `apple_sleeping_wrist_temperature` | sample | r | — | avg, min, max | `celsius` (°C) |
| `atrial_fibrillation_burden` | sample | r | — | avg, min, max | `percent` (%) |
| `blood_alcohol_content` | sample | rw | — | avg, min, max | `percent` (%) |
| `blood_glucose` | sample | rw | rw | avg, min, max | `millimolesPerLiter` (mmol/L), `specimenSource?` Android only, `mealType?`, `relationToMeal?` Android only |
| `blood_pressure` | sample | rw | rw | avg, min, max | `systolicMmHg` (mmHg), `diastolicMmHg` (mmHg), `bodyPosition?` Android only, `measurementLocation?` Android only |
| `body_temperature` | sample | rw | rw | avg, min, max | `celsius` (°C), `measurementLocation?` Android only |
| `electrocardiogram` | interval | r | — | count | `classification`, `symptomsStatus?`, `averageBpm?` (beats/min), `samplingFrequencyHz?` (Hz), `voltageCount?` (count) |
| `electrodermal_activity` | sample | rw | — | avg, min, max | `microsiemens` (µS) |
| `heart_rate` | sample | rw | rw | avg, min, max, count | `bpm` (beats/min) |
| `heart_rate_recovery_one_minute` | sample | rw | — | avg, min, max | `bpm` (beats/min) |
| `heartbeat_series` | interval | r | — | count | `count?` (count), `beats` |
| `high_heart_rate_event` | interval | r | — | count, duration | — |
| `hrv_rmssd` | sample | — | rw | avg, min, max | `milliseconds` (ms) |
| `hrv_sdnn` | sample | rw | — | avg, min, max | `milliseconds` (ms) |
| `insulin_delivery` | interval | rw | — | sum | `internationalUnits` (IU), `reason` |
| `irregular_heart_rhythm_event` | interval | r | — | count, duration | — |
| `low_cardio_fitness_event` | interval | r | — | count, duration | — |
| `low_heart_rate_event` | interval | r | — | count, duration | — |
| `oxygen_saturation` | sample | rw | rw | avg, min, max | `percent` (%) |
| `peripheral_perfusion_index` | sample | rw | — | avg, min, max | `percent` (%) |
| `respiratory_rate` | sample | rw | rw | avg, min, max | `breathsPerMinute` (breaths/min) |
| `resting_heart_rate` | sample | rw | rw | avg, min, max | `bpm` (beats/min) |
| `skin_temperature` | sample | — | rw | avg, min, max | `deltaCelsius` (°C), `baselineCelsius?` (°C) Android only, `measurementLocation?` |
| `walking_heart_rate_average` | sample | r | — | avg, min, max | `bpm` (beats/min) |

## wellness

| Type | Kind | iOS | Android | Aggregate | Value |
|---|---|---|---|---|---|
| `handwashing_event` | interval | rw | — | count, duration | — |
| `mindfulness_session` | session | rw | rw | duration, count | `sessionType?`, `title?` Android only, `notes?` Android only |
| `toothbrushing_event` | interval | rw | — | count, duration | — |
