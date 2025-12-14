$(function () {
    const $body = $(".content-body");
    const role = $body.data("role");

    // Hanya jalankan untuk peran pengelola lingkungan
    if (!role || !["ADMIN", "RW", "RT"].includes(role)) {
        return;
    }

    const formatNumber = (value) => {
        if (value === null || value === undefined) return "-";
        try {
            return value.toLocaleString("id-ID");
        } catch (e) {
            return value;
        }
    };

    const formatDate = (value) => {
        if (!value) return "-";
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return "-";
        return date.toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    };

    const mapStatusLabel = (status) => {
        switch (status) {
            case "MENUNGGU":
                return { label: "Menunggu", color: "badge-light-warning" };
            case "DISETUJUI":
                return { label: "Disetujui", color: "badge-light-success" };
            case "DITOLAK":
                return { label: "Ditolak", color: "badge-light-danger" };
            default:
                return { label: status || "-", color: "badge-light-secondary" };
        }
    };

    const renderStats = (data) => {
        $("#stat-total-warga").text(formatNumber(data.totalWarga));
        $("#stat-total-kk").text(formatNumber(data.totalKK));
        $("#stat-total-users").text(formatNumber(data.totalUsers));
        $("#stat-total-pengajuan").text(formatNumber(data.totalPengajuan));
    };

    const renderStatusChart = (statusData) => {
        const element = document.querySelector("#chart-pengajuan-status");
        if (!element || typeof ApexCharts === "undefined") return;

        const series = [];
        const labels = [];

        const order = ["MENUNGGU", "DISETUJUI", "DITOLAK"];
        const labelMap = {
            MENUNGGU: "Menunggu",
            DISETUJUI: "Disetujui",
            DITOLAK: "Ditolak"
        };

        order.forEach((key) => {
            labels.push(labelMap[key]);
            series.push(statusData[key] || 0);
        });

        const options = {
            chart: {
                type: "donut",
                height: 280
            },
            labels,
            series,
            dataLabels: {
                enabled: true
            },
            legend: {
                position: "bottom"
            },
            colors: ["#ff9f43", "#28c76f", "#ea5455"],
            stroke: {
                width: 0
            },
            noData: {
                text: "Belum ada data pengajuan"
            }
        };

        const chart = new ApexCharts(element, options);
        chart.render();
    };

    const renderJenisChart = (jenisData) => {
        const element = document.querySelector("#chart-pengajuan-jenis");
        if (!element || typeof ApexCharts === "undefined") return;

        const top = jenisData.slice(0, 6);
        const categories = top.map((item) => item.nama_surat);
        const seriesData = top.map((item) => item.total);

        const options = {
            chart: {
                type: "bar",
                height: 280,
                toolbar: { show: false }
            },
            series: [
                {
                    name: "Pengajuan",
                    data: seriesData
                }
            ],
            xaxis: {
                categories,
                labels: {
                    style: {
                        fontSize: "0.86rem"
                    }
                }
            },
            plotOptions: {
                bar: {
                    horizontal: false,
                    columnWidth: "40%",
                    borderRadius: 4
                }
            },
            dataLabels: {
                enabled: false
            },
            colors: ["#7367f0"],
            noData: {
                text: "Belum ada data pengajuan"
            }
        };

        const chart = new ApexCharts(element, options);
        chart.render();
    };

    const renderLatestTable = (rows) => {
        const $tbody = $("#table-latest-pengajuan");
        $tbody.empty();

        if (!rows || !rows.length) {
            $tbody.append(
                '<tr><td colspan="5" class="text-center text-muted py-2">Belum ada data pengajuan.</td></tr>'
            );
            return;
    }

        rows.forEach((item, index) => {
            const statusInfo = mapStatusLabel(item.status);
            const html = `
                <tr>
                    <td>${index + 1}</td>
                    <td>${item.jenis_surat || "-"}</td>
                    <td>${item.pemohon || "-"}</td>
                    <td>
                        <span class="badge ${statusInfo.color}">${statusInfo.label}</span>
                    </td>
                    <td>${formatDate(item.tanggal_pengajuan)}</td>
                </tr>
            `;
            $tbody.append(html);
        });
    };

    const showError = (message) => {
        if (typeof toastr !== "undefined") {
            toastr.error(message || "Gagal memuat data dashboard.", "Error", {
                closeButton: true,
                tapToDismiss: false
            });
        }
    };

    $.ajax({
        url: "/api/v1/dashboard-stats",
        method: "GET",
        dataType: "json"
    })
        .done((response) => {
            if (!response || !response.success || !response.data) {
                showError(response && response.error);
                return;
            }

            const data = response.data;
            renderStats(data);
            renderStatusChart(data.pengajuanByStatus || {});
            renderJenisChart(data.pengajuanByJenis || []);
            renderLatestTable(data.latestPengajuan || []);
        })
        .fail((xhr) => {
            if (xhr && xhr.status === 403) {
                // role tidak berhak; cukup diam di dashboard
                return;
            }
            showError();
        });
});


