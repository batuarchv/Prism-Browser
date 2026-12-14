// Prism's Bluetooth listener for phone sign-in (0.62). Prints one JSON line per state change and per
// caBLE advert (service data under the FIDO 0xFFF9 or Google 0xFDE2 UUIDs). Prism reads the adverts with
// the QR code's secret; this helper never sees keys. Exits when Prism closes stdin, or after 5 minutes.
import Foundation
import CoreBluetooth

final class Listener: NSObject, CBCentralManagerDelegate {
  private var central: CBCentralManager!
  private let wanted: Set<CBUUID> = [CBUUID(string: "FFF9"), CBUUID(string: "FDE2")]
  private var seen: [String: Date] = [:]
  override init() {
    super.init()
    central = CBCentralManager(delegate: self, queue: nil)
  }
  private func emit(_ object: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: object),
          let line = String(data: data, encoding: .utf8) else { return }
    FileHandle.standardOutput.write((line + "\n").data(using: .utf8)!)
  }
  func centralManagerDidUpdateState(_ central: CBCentralManager) {
    switch central.state {
    case .poweredOn:
      emit(["state": "on"])
      central.scanForPeripherals(withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: true])
    case .poweredOff: emit(["state": "off"])
    case .unauthorized: emit(["state": "unauthorized"])
    case .unsupported: emit(["state": "unsupported"])
    case .resetting: emit(["state": "resetting"])
    default: emit(["state": "unknown"])
    }
  }
  func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                      advertisementData: [String: Any], rssi RSSI: NSNumber) {
    guard let serviceData = advertisementData[CBAdvertisementDataServiceDataKey] as? [CBUUID: Data] else { return }
    for (uuid, data) in serviceData where wanted.contains(uuid) && data.count == 20 {
      let hex = data.map { String(format: "%02x", $0) }.joined()
      if let last = seen[hex], Date().timeIntervalSince(last) < 1 { continue }
      seen[hex] = Date()
      emit(["advert": hex])
    }
  }
}

let listener = Listener()
DispatchQueue.global().async {
  while readLine() != nil {}
  exit(0)
}
DispatchQueue.main.asyncAfter(deadline: .now() + 300) { exit(0) }
RunLoop.main.run()
