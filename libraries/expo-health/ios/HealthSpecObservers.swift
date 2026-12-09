import ExpoModulesCore
import HealthKit
import UIKit

/**
 HealthKit observer queries, shared by the module and the app delegate subscriber.

 Background delivery only wakes an app that has an observer query for the type; Apple requires those queries to
 be set up while the app finishes launching, before JavaScript runs. Identifiers registered for background
 delivery are therefore persisted, and `HealthSpecAppDelegateSubscriber` re-creates their observers at launch.
 A change that arrives while nothing in JavaScript is listening is kept until `takePending()`.

 HealthKit expects its completion handler once the app has handled an update, and stops background delivery for
 apps that never call it. Each update is a delivery: its completion handler is held, with a background task to
 keep the app running, until JavaScript reports the subscribers done (`finish`) or `deliveryTimeout` passes.
 */
final class HealthSpecObservers {
  static let shared = HealthSpecObservers()
  static let changed = Notification.Name("dev.healthspec.observedChange")

  private static let backgroundKey = "dev.healthspec.backgroundIdentifiers"

  private let store = HKHealthStore()
  private let lock = NSLock()
  private var queries: [String: HKObserverQuery] = [:]
  private var launchQueries: [String: HKObserverQuery] = [:]
  private var pending = Set<String>()
  private var pendingDeliveries: [String] = []
  private var completions: [String: () -> Void] = [:]
  private var listening = false

  /// HealthKit allows about 30 seconds for a background update; finish before it gives up on the app.
  static let deliveryTimeout: TimeInterval = 25

  var backgroundIdentifiers: [String] {
    UserDefaults.standard.stringArray(forKey: Self.backgroundKey) ?? []
  }

  func setBackground(_ identifier: String, enabled: Bool) {
    lock.lock()
    defer { lock.unlock() }
    var set = Set(backgroundIdentifiers)
    if enabled { set.insert(identifier) } else { set.remove(identifier) }
    UserDefaults.standard.set(set.sorted(), forKey: Self.backgroundKey)
  }

  func setListening(_ value: Bool) {
    lock.lock()
    listening = value
    lock.unlock()
  }

  /// Identifiers that changed while nothing was listening, and the deliveries waiting on them; clears both.
  func takePending() -> (identifiers: [String], deliveries: [String]) {
    lock.lock()
    defer { lock.unlock() }
    let out = (pending.sorted(), pendingDeliveries)
    pending.removeAll()
    pendingDeliveries.removeAll()
    return out
  }

  /// Tells HealthKit a delivery has been handled. Safe to call twice; the second call does nothing.
  func finish(_ delivery: String) {
    lock.lock()
    let completion = completions.removeValue(forKey: delivery)
    lock.unlock()
    completion?()
  }

  func finishAll() {
    lock.lock()
    let all = Array(completions.values)
    completions.removeAll()
    pendingDeliveries.removeAll()
    lock.unlock()
    all.forEach { $0() }
  }

  /// Identifiers registered for background delivery, as `disableAll` forgets them.
  func clearBackground() {
    lock.lock()
    defer { lock.unlock() }
    UserDefaults.standard.removeObject(forKey: Self.backgroundKey)
  }

  /// A foreground observer for a JavaScript subscription. Returns its id.
  func start(_ type: HKSampleType) -> String {
    let id = UUID().uuidString
    let query = makeQuery(type)
    lock.lock()
    queries[id] = query
    lock.unlock()
    store.execute(query)
    return id
  }

  func stop(_ id: String) {
    lock.lock()
    let query = queries.removeValue(forKey: id)
    lock.unlock()
    if let query { store.stop(query) }
  }

  func stopAll() {
    lock.lock()
    let all = Array(queries.values)
    queries.removeAll()
    lock.unlock()
    all.forEach { store.stop($0) }
  }

  /// Observers for every identifier registered for background delivery. Called once while the app launches.
  func startLaunchObservers() {
    for identifier in backgroundIdentifiers {
      guard let type = objectType(identifier) as? HKSampleType else { continue }
      lock.lock()
      let exists = launchQueries[identifier] != nil
      lock.unlock()
      if exists { continue }
      let query = makeQuery(type)
      lock.lock()
      launchQueries[identifier] = query
      lock.unlock()
      store.execute(query)
    }
  }

  private func makeQuery(_ type: HKSampleType) -> HKObserverQuery {
    let identifier = type.identifier
    return HKObserverQuery(sampleType: type, predicate: nil) { [weak self] _, completion, error in
      guard let self, error == nil else {
        completion()
        return
      }
      self.record(identifier, completion)
    }
  }

  private func record(_ identifier: String, _ completion: @escaping HKObserverQueryCompletionHandler) {
    let delivery = UUID().uuidString
    // A background task keeps the app running while JavaScript handles the update; it ends with the delivery.
    var task = UIBackgroundTaskIdentifier.invalid
    let done = {
      completion()
      if task != .invalid { UIApplication.shared.endBackgroundTask(task) }
    }
    task = UIApplication.shared.beginBackgroundTask(withName: "dev.healthspec.delivery") { [weak self] in self?.finish(delivery) }
    lock.lock()
    completions[delivery] = done
    let deliver = listening
    if !deliver {
      pending.insert(identifier)
      pendingDeliveries.append(delivery)
    }
    lock.unlock()
    DispatchQueue.global().asyncAfter(deadline: .now() + Self.deliveryTimeout) { [weak self] in self?.finish(delivery) }
    if deliver {
      NotificationCenter.default.post(name: Self.changed, object: nil, userInfo: ["identifier": identifier, "deliveryId": delivery])
    }
  }
}

/// Registered in expo-module.config.json so observers for background delivery exist before JavaScript starts.
public class HealthSpecAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    if HKHealthStore.isHealthDataAvailable() {
      HealthSpecObservers.shared.startLaunchObservers()
    }
    return true
  }
}
