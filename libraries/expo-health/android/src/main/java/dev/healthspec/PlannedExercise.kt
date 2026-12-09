// COPIED from packages/google/src/main/kotlin/dev/healthspec/PlannedExercise.kt by `pnpm codegen` — edit the original, not this file.
package dev.healthspec

import androidx.health.connect.client.records.ExerciseCompletionGoal
import androidx.health.connect.client.records.ExercisePerformanceTarget
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.PlannedExerciseBlock
import androidx.health.connect.client.records.PlannedExerciseStep
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Length
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.units.Power
import androidx.health.connect.client.units.Velocity
import dev.healthspec.generated.HealthSpecEnums
import java.time.Duration

/**
 * planned_exercise_session's nested shape (spec/schema/types/planned_exercise_session.json) to and from Health
 * Connect's PlannedExerciseBlock / PlannedExerciseStep, completion goals and performance targets.
 */
internal object PlannedExercise {
  private val phases = mapOf(
    "warmup" to PlannedExerciseStep.EXERCISE_PHASE_WARMUP,
    "active" to PlannedExerciseStep.EXERCISE_PHASE_ACTIVE,
    "cooldown" to PlannedExerciseStep.EXERCISE_PHASE_COOLDOWN,
    "recovery" to PlannedExerciseStep.EXERCISE_PHASE_RECOVERY,
    "rest" to PlannedExerciseStep.EXERCISE_PHASE_REST,
    "unknown" to PlannedExerciseStep.EXERCISE_PHASE_UNKNOWN,
  )
  private val phaseById = phases.entries.associate { (k, v) -> v to k }

  fun blockToJson(block: PlannedExerciseBlock): Map<String, Any?> =
    mapOf(
      "repetitions" to block.repetitions,
      "description" to block.description,
      "steps" to block.steps.map(::stepToJson),
    ).filterValues { it != null }

  private fun stepToJson(step: PlannedExerciseStep): Map<String, Any?> =
    mapOf(
      "activity" to (HealthSpecEnums.exerciseTypeById[step.exerciseType] ?: "other"),
      "phase" to (phaseById[step.exercisePhase] ?: "unknown"),
      "description" to step.description,
      "goal" to goalToJson(step.completionGoal),
      "targets" to step.performanceTargets.map(::targetToJson).takeIf { it.isNotEmpty() },
    ).filterValues { it != null }

  private fun goalToJson(goal: ExerciseCompletionGoal): Map<String, Any?> = when (goal) {
    is ExerciseCompletionGoal.DistanceGoal -> mapOf("type" to "distance", "meters" to goal.distance.inMeters)
    is ExerciseCompletionGoal.DistanceAndDurationGoal -> mapOf("type" to "distance_and_duration", "meters" to goal.distance.inMeters, "seconds" to goal.duration.toMillis() / 1000.0)
    is ExerciseCompletionGoal.StepsGoal -> mapOf("type" to "steps", "count" to goal.steps)
    is ExerciseCompletionGoal.DurationGoal -> mapOf("type" to "duration", "seconds" to goal.duration.toMillis() / 1000.0)
    is ExerciseCompletionGoal.RepetitionsGoal -> mapOf("type" to "repetitions", "count" to goal.repetitions)
    is ExerciseCompletionGoal.TotalCaloriesBurnedGoal -> mapOf("type" to "total_energy", "kilocalories" to goal.totalCalories.inKilocalories)
    is ExerciseCompletionGoal.ActiveCaloriesBurnedGoal -> mapOf("type" to "active_energy", "kilocalories" to goal.activeCalories.inKilocalories)
    ExerciseCompletionGoal.ManualCompletion -> mapOf("type" to "manual")
    else -> mapOf("type" to "unknown")
  }

  private fun targetToJson(target: ExercisePerformanceTarget): Map<String, Any?> = when (target) {
    is ExercisePerformanceTarget.PowerTarget -> mapOf("type" to "power", "minWatts" to target.minPower.inWatts, "maxWatts" to target.maxPower.inWatts)
    is ExercisePerformanceTarget.SpeedTarget -> mapOf("type" to "speed", "minMetersPerSecond" to target.minSpeed.inMetersPerSecond, "maxMetersPerSecond" to target.maxSpeed.inMetersPerSecond)
    is ExercisePerformanceTarget.CadenceTarget -> mapOf("type" to "cadence", "minPerMinute" to target.minCadence, "maxPerMinute" to target.maxCadence)
    is ExercisePerformanceTarget.HeartRateTarget -> mapOf("type" to "heart_rate", "minBpm" to target.minHeartRate, "maxBpm" to target.maxHeartRate)
    is ExercisePerformanceTarget.WeightTarget -> mapOf("type" to "weight", "kilograms" to target.mass.inKilograms)
    is ExercisePerformanceTarget.RateOfPerceivedExertionTarget -> mapOf("type" to "rpe", "rpe" to target.rpe)
    ExercisePerformanceTarget.AmrapTarget -> mapOf("type" to "amrap")
    else -> mapOf("type" to "unknown")
  }

  fun blockFromJson(json: Map<String, Any?>): PlannedExerciseBlock =
    PlannedExerciseBlock(
      repetitions = int(json, "repetitions") ?: 1,
      steps = (json["steps"] as? List<*>)?.map { stepFromJson(it as? Map<String, Any?> ?: throw IllegalArgumentException("a step must be an object")) }
        ?: throw IllegalArgumentException("a block needs steps"),
      description = json["description"] as? String,
    )

  private fun stepFromJson(json: Map<String, Any?>): PlannedExerciseStep =
    PlannedExerciseStep(
      exerciseType = HealthSpecEnums.exerciseType[json["activity"] as? String] ?: ExerciseSessionRecord.EXERCISE_TYPE_OTHER_WORKOUT,
      exercisePhase = phases[json["phase"] as? String] ?: PlannedExerciseStep.EXERCISE_PHASE_UNKNOWN,
      completionGoal = goalFromJson(json["goal"] as? Map<String, Any?> ?: throw IllegalArgumentException("a step needs a goal")),
      performanceTargets = (json["targets"] as? List<*>)?.map { targetFromJson(it as? Map<String, Any?> ?: throw IllegalArgumentException("a target must be an object")) } ?: emptyList(),
      description = json["description"] as? String,
    )

  private fun goalFromJson(json: Map<String, Any?>): ExerciseCompletionGoal {
    fun need(key: String): Double = num(json, key) ?: throw IllegalArgumentException("a ${json["type"]} goal needs $key")
    return when (json["type"]) {
      "distance" -> ExerciseCompletionGoal.DistanceGoal(Length.meters(need("meters")))
      "distance_and_duration" -> ExerciseCompletionGoal.DistanceAndDurationGoal(Length.meters(need("meters")), seconds(need("seconds")))
      "steps" -> ExerciseCompletionGoal.StepsGoal(need("count").toInt())
      "duration" -> ExerciseCompletionGoal.DurationGoal(seconds(need("seconds")))
      "repetitions" -> ExerciseCompletionGoal.RepetitionsGoal(need("count").toInt())
      "total_energy" -> ExerciseCompletionGoal.TotalCaloriesBurnedGoal(Energy.kilocalories(need("kilocalories")))
      "active_energy" -> ExerciseCompletionGoal.ActiveCaloriesBurnedGoal(Energy.kilocalories(need("kilocalories")))
      "manual" -> ExerciseCompletionGoal.ManualCompletion
      "unknown" -> ExerciseCompletionGoal.UnknownGoal
      else -> throw IllegalArgumentException("unknown goal type ${json["type"]}")
    }
  }

  private fun targetFromJson(json: Map<String, Any?>): ExercisePerformanceTarget {
    fun need(key: String): Double = num(json, key) ?: throw IllegalArgumentException("a ${json["type"]} target needs $key")
    return when (json["type"]) {
      "power" -> ExercisePerformanceTarget.PowerTarget(Power.watts(need("minWatts")), Power.watts(need("maxWatts")))
      "speed" -> ExercisePerformanceTarget.SpeedTarget(Velocity.metersPerSecond(need("minMetersPerSecond")), Velocity.metersPerSecond(need("maxMetersPerSecond")))
      "cadence" -> ExercisePerformanceTarget.CadenceTarget(need("minPerMinute"), need("maxPerMinute"))
      "heart_rate" -> ExercisePerformanceTarget.HeartRateTarget(need("minBpm"), need("maxBpm"))
      "weight" -> ExercisePerformanceTarget.WeightTarget(Mass.kilograms(need("kilograms")))
      "rpe" -> ExercisePerformanceTarget.RateOfPerceivedExertionTarget(need("rpe").toInt())
      "amrap" -> ExercisePerformanceTarget.AmrapTarget
      "unknown" -> ExercisePerformanceTarget.UnknownTarget
      else -> throw IllegalArgumentException("unknown target type ${json["type"]}")
    }
  }

  private fun num(map: Map<String, Any?>, key: String): Double? = (map[key] as? Number)?.toDouble()
  private fun int(map: Map<String, Any?>, key: String): Int? = (map[key] as? Number)?.toInt()
  private fun seconds(value: Double): Duration = Duration.ofMillis(Math.round(value * 1000))
}
