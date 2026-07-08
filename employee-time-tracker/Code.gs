/**
 * Google Apps Script - Backend for Employee Time Tracker
 * 
 * Instructions:
 * 1. Open Google Sheets (https://sheets.google.com).
 * 2. Create a new Spreadsheet and name it "Employee Time Tracker" / "שעון נוכחות עובדים".
 * 3. Go to "Extensions" > "Apps Script".
 * 4. Replace all code in the script editor with this file (Code.gs).
 * 5. Click the Save icon.
 * 6. Click "Deploy" > "New deployment".
 * 7. Click the gear icon (Select type) and choose "Web app".
 * 8. Set settings:
 *    - Description: "Employee Time Tracker Backend"
 *    - Execute as: "Me (your email)"
 *    - Who has access: "Anyone" (This is required for the web app fetch to work)
 * 9. Click "Deploy". Authorize permissions when prompted.
 * 10. Copy the Web App URL (starts with https://script.google.com/macros/s/...) and paste it into the app's settings.
 */

// Global config
var PASSCODE = "1234";

function doPost(e) {
  try {
    var params = JSON.parse(e.postData.contents);
    var action = params.action;
    var data = params.data || {};
    
    // Open the spreadsheet bound to this script
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    setupSheets(ss);
    
    var response;
    
    switch (action) {
      case "get_initial_data":
        response = getInitialData(ss);
        break;
      case "sync_shifts":
        response = syncShifts(ss, data.shifts, data.locks, data.requests, data.employees);
        break;
      case "save_shift":
        response = saveShift(ss, data.shift);
        break;
      case "lock_month":
        response = lockMonth(ss, data.lockState);
        break;
      case "unlock_month":
        response = unlockMonth(ss, data.employeeName, data.month);
        break;
      case "submit_request":
        response = submitRequest(ss, data.request);
        break;
      case "update_request_status":
        response = updateRequestStatus(ss, data.requestId, data.status);
        break;
      case "export_excel":
        response = exportExcel(ss);
        break;
      default:
        return createJSONResponse({ success: false, error: "Action not supported: " + action });
    }
    
    return createJSONResponse({ success: true, data: response });
  } catch (error) {
    return createJSONResponse({ success: false, error: error.toString() });
  }
}

function doGet(e) {
  return HtmlService.createHtmlOutput("<h3>Employee Time Tracker Backend is Active</h3><p>Please use POST requests with JSON payload to interact with this API.</p>");
}

function createJSONResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Automatically set up sheets if they do not exist
 */
function setupSheets(ss) {
  if (!ss) {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }
  if (!ss) {
    throw new Error("לא נמצא גיליון אלקטרוני פעיל. אנא ודא שהקוד מורץ מתוך Google Sheets דרך תפריט 'תוספים' > 'Apps Script'.");
  }
  // 1. Shifts Sheet
  var shiftsSheet = ss.getSheetByName("Shifts");
  if (!shiftsSheet) {
    shiftsSheet = ss.insertSheet("Shifts");
    shiftsSheet.appendRow(["ID", "Employee Name", "Date", "In Time", "Out Time", "Total Hours", "Status", "Notes", "Category"]);
    shiftsSheet.getRange("A1:I1").setFontWeight("bold").setBackground("#e2e8f0");
  } else {
    var headerValue = shiftsSheet.getRange("I1").getValue();
    if (headerValue !== "Category") {
      shiftsSheet.getRange("I1").setValue("Category").setFontWeight("bold").setBackground("#e2e8f0");
    }
  }
  
  // 2. Locks Sheet
  var locksSheet = ss.getSheetByName("Locks");
  if (!locksSheet) {
    locksSheet = ss.insertSheet("Locks");
    locksSheet.appendRow(["ID", "Employee Name", "Month", "Locked", "Locked At"]);
    locksSheet.getRange("A1:E1").setFontWeight("bold").setBackground("#e2e8f0");
  }
  
  // 3. Requests Sheet
  var requestsSheet = ss.getSheetByName("Requests");
  if (!requestsSheet) {
    requestsSheet = ss.insertSheet("Requests");
    requestsSheet.appendRow(["ID", "Employee Name", "Date", "In Time", "Out Time", "Notes", "Status", "Created At", "Category"]);
    requestsSheet.getRange("A1:I1").setFontWeight("bold").setBackground("#e2e8f0");
  } else {
    var headerValue = requestsSheet.getRange("I1").getValue();
    if (headerValue !== "Category") {
      requestsSheet.getRange("I1").setValue("Category").setFontWeight("bold").setBackground("#e2e8f0");
    }
  }

  // 4. Employees_DB Sheet
  var employeesSheet = ss.getSheetByName("Employees_DB");
  if (!employeesSheet) {
    employeesSheet = ss.insertSheet("Employees_DB");
    employeesSheet.appendRow(["Employee ID", "First Name"]);
    employeesSheet.getRange("A1:B1").setFontWeight("bold").setBackground("#e2e8f0");
    // Seed initial values
    employeesSheet.appendRow(["1111", "עובד א"]);
    employeesSheet.appendRow(["2222", "עובד ב"]);
  }
}

/**
 * Fetch all database arrays to feed the client-side state
 */
function getInitialData(ss) {
  if (!ss) {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }
  if (!ss) {
    return { shifts: [], locks: [], requests: [], employees: [] };
  }
  var shiftsSheet = ss.getSheetByName("Shifts");
  var locksSheet = ss.getSheetByName("Locks");
  var requestsSheet = ss.getSheetByName("Requests");
  var employeesSheet = ss.getSheetByName("Employees_DB");
  
  var shifts = [];
  var locks = [];
  var requests = [];
  var employees = [];
  
  // Get shifts
  if (shiftsSheet) {
    var shiftsValues = shiftsSheet.getDataRange().getValues();
    for (var i = 1; i < shiftsValues.length; i++) {
      var row = shiftsValues[i];
      if (row[0]) {
        shifts.push({
          id: row[0].toString(),
          employeeName: row[1],
          date: formatDate(row[2]),
          inTime: row[3],
          outTime: row[4] || null,
          totalHours: row[5] !== "" ? parseFloat(row[5]) : null,
          status: row[6],
          notes: row[7] || "",
          category: row[8] || "עבודה"
        });
      }
    }
  }
  
  // Get locks
  if (locksSheet) {
    var locksValues = locksSheet.getDataRange().getValues();
    for (var i = 1; i < locksValues.length; i++) {
      var row = locksValues[i];
      if (row[0]) {
        locks.push({
          id: row[0].toString(),
          employeeName: row[1],
          month: row[2].toString(),
          locked: row[3] === true || row[3] === "TRUE",
          lockedAt: row[4] ? row[4].toString() : ""
        });
      }
    }
  }
  
  // Get requests
  if (requestsSheet) {
    var reqValues = requestsSheet.getDataRange().getValues();
    for (var i = 1; i < reqValues.length; i++) {
      var row = reqValues[i];
      if (row[0]) {
        requests.push({
          id: row[0].toString(),
          employeeName: row[1],
          date: formatDate(row[2]),
          inTime: row[3],
          outTime: row[4],
          notes: row[5] || "",
          status: row[6],
          createdAt: row[7] ? row[7].toString() : "",
          category: row[8] || "עבודה"
        });
      }
    }
  }

  // Get employees from Employees_DB
  if (employeesSheet) {
    var empValues = employeesSheet.getDataRange().getValues();
    for (var i = 1; i < empValues.length; i++) {
      var row = empValues[i];
      if (row[0]) {
        employees.push({
          id: row[0].toString(),
          name: row[1].toString()
        });
      }
    }
  } else {
    employees = [
      { id: "1111", name: "עובד א" },
      { id: "2222", name: "עובד ב" }
    ];
  }
  
  return {
    shifts: shifts,
    locks: locks,
    requests: requests,
    employees: employees
  };
}

/**
 * Handle a full batch sync if client was offline or to ensure alignment
 */
function syncShifts(ss, clientShifts, clientLocks, clientRequests, clientEmployees) {
  if (!ss) {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }
  if (!ss) {
    throw new Error("No active spreadsheet found");
  }
  // Clear and rewrite Sheets or merge carefully.
  // For simplicity and safety in rapid-prototype, we rewrite tables to avoid complex diff.
  if (clientShifts) {
    var shiftsSheet = ss.getSheetByName("Shifts");
    shiftsSheet.clearContents();
    shiftsSheet.appendRow(["ID", "Employee Name", "Date", "In Time", "Out Time", "Total Hours", "Status", "Notes", "Category"]);
    shiftsSheet.getRange("A1:I1").setFontWeight("bold").setBackground("#e2e8f0");
    
    if (clientShifts.length > 0) {
      var rows = clientShifts.map(function(s) {
        return [s.id, s.employeeName, s.date, s.inTime, s.outTime || "", s.totalHours !== null ? s.totalHours : "", s.status, s.notes || "", s.category || "עבודה"];
      });
      shiftsSheet.getRange(2, 1, rows.length, 9).setValues(rows);
    }
  }
  
  if (clientLocks) {
    var locksSheet = ss.getSheetByName("Locks");
    locksSheet.clearContents();
    locksSheet.appendRow(["ID", "Employee Name", "Month", "Locked", "Locked At"]);
    locksSheet.getRange("A1:E1").setFontWeight("bold").setBackground("#e2e8f0");
    
    if (clientLocks.length > 0) {
      var rows = clientLocks.map(function(l) {
        return [l.id, l.employeeName, l.month, l.locked, l.lockedAt || ""];
      });
      locksSheet.getRange(2, 1, rows.length, 5).setValues(rows);
    }
  }
  
  if (clientRequests) {
    var requestsSheet = ss.getSheetByName("Requests");
    requestsSheet.clearContents();
    requestsSheet.appendRow(["ID", "Employee Name", "Date", "In Time", "Out Time", "Notes", "Status", "Created At", "Category"]);
    requestsSheet.getRange("A1:I1").setFontWeight("bold").setBackground("#e2e8f0");
    
    if (clientRequests.length > 0) {
      var rows = clientRequests.map(function(r) {
        return [r.id, r.employeeName, r.date, r.inTime, r.outTime, r.notes, r.status, r.createdAt, r.category || "עבודה"];
      });
      requestsSheet.getRange(2, 1, rows.length, 9).setValues(rows);
    }
  }

  if (clientEmployees) {
    var employeesSheet = ss.getSheetByName("Employees_DB");
    if (!employeesSheet) {
      employeesSheet = ss.insertSheet("Employees_DB");
    }
    employeesSheet.clearContents();
    employeesSheet.appendRow(["Employee ID", "First Name"]);
    employeesSheet.getRange("A1:B1").setFontWeight("bold").setBackground("#e2e8f0");
    
    if (clientEmployees.length > 0) {
      var rows = clientEmployees.map(function(e) {
        return [e.id.toString(), e.name.toString()];
      });
      employeesSheet.getRange(2, 1, rows.length, 2).setValues(rows);
    }
  }
  
  return getInitialData(ss);
}

/**
 * Save or update a single shift record
 */
function saveShift(ss, shift) {
  var sheet = ss.getSheetByName("Shifts");
  var values = sheet.getDataRange().getValues();
  var foundRowIndex = -1;
  
  for (var i = 1; i < values.length; i++) {
    if (values[i][0].toString() === shift.id) {
      foundRowIndex = i + 1; // 1-based index for sheet
      break;
    }
  }
  
  var rowData = [
    shift.id,
    shift.employeeName,
    shift.date,
    shift.inTime,
    shift.outTime || "",
    shift.totalHours !== null ? shift.totalHours : "",
    shift.status,
    shift.notes || "",
    shift.category || "עבודה"
  ];
  
  if (foundRowIndex !== -1) {
    sheet.getRange(foundRowIndex, 1, 1, 9).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }
  
  return { success: true };
}

/**
 * Lock a month for an employee
 */
function lockMonth(ss, lockState) {
  var sheet = ss.getSheetByName("Locks");
  var values = sheet.getDataRange().getValues();
  var foundRowIndex = -1;
  
  for (var i = 1; i < values.length; i++) {
    if (values[i][0].toString() === lockState.id) {
      foundRowIndex = i + 1;
      break;
    }
  }
  
  var rowData = [
    lockState.id,
    lockState.employeeName,
    lockState.month,
    lockState.locked,
    lockState.lockedAt || new Date().toISOString()
  ];
  
  if (foundRowIndex !== -1) {
    sheet.getRange(foundRowIndex, 1, 1, 5).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }
  
  return { success: true };
}

/**
 * Unlock a month
 */
function unlockMonth(ss, employeeName, month) {
  var sheet = ss.getSheetByName("Locks");
  var id = employeeName + "_" + month;
  var values = sheet.getDataRange().getValues();
  
  for (var i = 1; i < values.length; i++) {
    if (values[i][0].toString() === id) {
      sheet.getRange(i + 1, 4).setValue(false); // Locked = false
      sheet.getRange(i + 1, 5).setValue(new Date().toISOString() + " (Unlocked)");
      break;
    }
  }
  return { success: true };
}

/**
 * Submit manual shift request
 */
function submitRequest(ss, req) {
  var sheet = ss.getSheetByName("Requests");
  var rowData = [
    req.id,
    req.employeeName,
    req.date,
    req.inTime,
    req.outTime,
    req.notes,
    req.status,
    req.createdAt || new Date().toISOString(),
    req.category || "עבודה"
  ];
  sheet.appendRow(rowData);
  return { success: true };
}

/**
 * Approve or Reject shift requests and sync to shifts sheet if approved
 */
function updateRequestStatus(ss, requestId, status) {
  var reqSheet = ss.getSheetByName("Requests");
  var reqValues = reqSheet.getDataRange().getValues();
  var foundIndex = -1;
  
  for (var i = 1; i < reqValues.length; i++) {
    if (reqValues[i][0].toString() === requestId) {
      foundIndex = i + 1;
      break;
    }
  }
  
  if (foundIndex === -1) {
    throw new Error("Request ID not found: " + requestId);
  }
  
  // Update status in Requests sheet
  reqSheet.getRange(foundIndex, 7).setValue(status);
  
  // If approved, add or update the shift in Shifts sheet
  if (status === "approved") {
    var row = reqValues[foundIndex - 1];
    var employeeName = row[1];
    var dateStr = formatDate(row[2]);
    var inTime = row[3];
    var outTime = row[4];
    var notes = row[5];
    var category = row[8] || "עבודה";
    
    // Calculate total hours
    var totalHours = calculateHoursDiff(inTime, outTime);
    
    var shiftId = "shift_" + employeeName.replace(/\s+/g, '') + "_" + dateStr.replace(/-/g, '');
    var shift = {
      id: shiftId,
      employeeName: employeeName,
      date: dateStr,
      inTime: inTime,
      outTime: outTime,
      totalHours: totalHours,
      status: "Manual",
      notes: "בקשה שאושרה: " + notes,
      category: category
    };
    
    saveShift(ss, shift);
  }
  
  return { success: true };
}

/**
 * Highly professional 1-click Excel Export Generator
 * Creates a NEW Spreadsheet fully styled RTL, separate sheets for Employee A and Employee B,
 * stylized headers, desaturated banners, alternate rows, and Excel SUM formulas.
 */
function exportExcel(ss) {
  var originalShifts = ss.getSheetByName("Shifts").getDataRange().getValues();
  
  // Create export file name with current Date/Month
  var now = new Date();
  var dateString = now.getFullYear() + "-" + (now.getMonth() + 1) + "-" + now.getDate();
  var exportFileName = "דוח שעות נוכחות - " + dateString;
  
  var exportSS = SpreadsheetApp.create(exportFileName);
  var defaultSheet = exportSS.getSheets()[0];
  
  var employees = ["עובד א", "עובד ב"];
  
  employees.forEach(function(emp) {
    var sheet = exportSS.insertSheet(emp);
    sheet.setSheetDirection(SpreadsheetApp.Direction.RIGHT_TO_LEFT);
    
    // Add banner and empty spacing
    sheet.getRange("A1:G1").merge().setValue("דוח ריכוז שעות עבודה חודשי - " + emp)
      .setFontSize(14)
      .setFontWeight("bold")
      .setFontColor("#ffffff")
      .setBackground("#334155") // Slate-700 desaturated dark gray
      .setHorizontalAlignment("center")
      .setVerticalAlignment("middle");
      
    sheet.setRowHeight(1, 40);
    
    // Headers
    var headers = ["מזהה", "תאריך", "שעת כניסה", "שעת יציאה", "סך שעות", "סטטוס משמרת", "הערות"];
    sheet.getRange("A3:G3").setValues([headers])
      .setFontWeight("bold")
      .setBackground("#475569") // Slate-600
      .setFontColor("#ffffff")
      .setHorizontalAlignment("center");
      
    sheet.setRowHeight(3, 26);
    
    // Filter and sort shifts for this employee
    var empShifts = [];
    for (var i = 1; i < originalShifts.length; i++) {
      var row = originalShifts[i];
      if (row[1] === emp) {
        empShifts.push({
          id: row[0],
          date: formatDate(row[2]),
          in: row[3],
          out: row[4],
          hours: row[5] !== "" ? parseFloat(row[5]) : null,
          status: row[6],
          notes: row[7] || ""
        });
      }
    }
    
    // Sort shifts by date ascending
    empShifts.sort(function(a, b) {
      return a.date.localeCompare(b.date);
    });
    
    // Write data rows
    var startRow = 4;
    var dataRows = [];
    for (var i = 0; i < empShifts.length; i++) {
      var s = empShifts[i];
      dataRows.push([
        s.id,
        s.date,
        s.in,
        s.out || "פעיל",
        s.hours !== null ? s.hours : "",
        s.status === "Normal" ? "רגיל" : (s.status === "Manual" ? "ידני" : "תיקון אוטומטי"),
        s.notes
      ]);
    }
    
    if (dataRows.length > 0) {
      var dataRange = sheet.getRange(startRow, 1, dataRows.length, 7);
      dataRange.setValues(dataRows)
        .setHorizontalAlignment("center")
        .setFontSize(10);
      
      // Styling alternating rows
      for (var r = 0; r < dataRows.length; r++) {
        var currentRowNum = startRow + r;
        var bg = (r % 2 === 0) ? "#f8fafc" : "#ffffff"; // very light pastel slate
        sheet.getRange("A" + currentRowNum + ":G" + currentRowNum).setBackground(bg);
        
        // Format hours column
        sheet.getRange("E" + currentRowNum).setNumberFormat("0.00");
      }
      
      // Add thin light-gray grid lines (borders)
      var fullDataRange = sheet.getRange(3, 1, dataRows.length + 1, 7);
      fullDataRange.setBorder(true, true, true, true, true, true, "#cbd5e1", SpreadsheetApp.BorderStyle.SOLID);
    }
    
    // Sum and summary calculation at bottom
    var summaryRowIndex = startRow + dataRows.length;
    sheet.getRange("A" + summaryRowIndex + ":D" + summaryRowIndex).merge().setValue("סה\"כ שעות עבודה משולמות:")
      .setFontWeight("bold")
      .setHorizontalAlignment("left")
      .setBackground("#f1f5f9");
      
    // Excel Sum Formula in E column
    var sumFormulaRange = "E4:E" + (summaryRowIndex - 1);
    var formulaRange = sheet.getRange("E" + summaryRowIndex);
    
    if (dataRows.length > 0) {
      formulaRange.setFormula("=SUM(" + sumFormulaRange + ")")
        .setFontWeight("bold")
        .setBackground("#e2e8f0")
        .setNumberFormat("0.00")
        .setHorizontalAlignment("center");
    } else {
      formulaRange.setValue(0).setFontWeight("bold").setBackground("#e2e8f0");
    }
    
    sheet.getRange("F" + summaryRowIndex + ":G" + summaryRowIndex).merge().setValue("")
      .setBackground("#f1f5f9");
      
    sheet.setRowHeight(summaryRowIndex, 28);
    
    // Auto fit column widths and standard adjustments to prevent truncation
    sheet.setColumnWidth(1, 140); // ID
    sheet.setColumnWidth(2, 110); // Date
    sheet.setColumnWidth(3, 90);  // In Time
    sheet.setColumnWidth(4, 90);  // Out Time
    sheet.setColumnWidth(5, 100); // Total Hours
    sheet.setColumnWidth(6, 120); // Status
    sheet.setColumnWidth(7, 200); // Notes
  });
  
  // Remove default Sheet1 created upon spreadsheet creation
  if (exportSS.getSheetByName("Sheet1")) {
    exportSS.deleteSheet(exportSS.getSheetByName("Sheet1"));
  }
  
  // Enable public sharing view link for the generated spreadsheet so admin can download it
  var file = DriveApp.getFileById(exportSS.getId());
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  
  return {
    spreadsheetUrl: exportSS.getUrl(),
    downloadUrl: "https://docs.google.com/spreadsheets/d/" + exportSS.getId() + "/export?format=xlsx",
    name: exportFileName
  };
}

// Helper Utilities

function formatDate(dateVal) {
  if (!dateVal) return "";
  if (dateVal instanceof Date) {
    var y = dateVal.getFullYear();
    var m = dateVal.getMonth() + 1;
    var d = dateVal.getDate();
    return y + "-" + (m < 10 ? "0" + m : m) + "-" + (d < 10 ? "0" + d : d);
  }
  // Try string format conversion if it looks like standard string date
  var str = dateVal.toString();
  if (str.indexOf("GMT") !== -1 || str.length > 15) {
    try {
      var dObj = new Date(str);
      var y = dObj.getFullYear();
      var m = dObj.getMonth() + 1;
      var d = dObj.getDate();
      if (!isNaN(y)) {
        return y + "-" + (m < 10 ? "0" + m : m) + "-" + (d < 10 ? "0" + d : d);
      }
    } catch(e) {}
  }
  return str.split("T")[0]; // YYYY-MM-DDT... -> YYYY-MM-DD
}

function calculateHoursDiff(inTime, outTime) {
  if (!inTime || !outTime) return 0;
  
  var inParts = inTime.split(":");
  var outParts = outTime.split(":");
  
  var inMin = parseInt(inParts[0]) * 60 + parseInt(inParts[1]);
  var outMin = parseInt(outParts[0]) * 60 + parseInt(outParts[1]);
  
  // Handle overnight shift
  if (outMin < inMin) {
    outMin += 24 * 60;
  }
  
  var diffMin = outMin - inMin;
  return parseFloat((diffMin / 60).toFixed(2));
}
